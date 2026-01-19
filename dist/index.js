"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClaudeSandbox = void 0;
const dockerode_1 = __importDefault(require("dockerode"));
const simple_git_1 = require("simple-git");
const chalk_1 = __importDefault(require("chalk"));
const credentials_1 = require("./credentials");
const git_monitor_1 = require("./git-monitor");
const container_1 = require("./container");
const ui_1 = require("./ui");
const web_server_1 = require("./web-server");
const docker_config_1 = require("./docker-config");
const path_1 = __importDefault(require("path"));
class ClaudeSandbox {
    docker;
    git;
    config;
    credentialManager;
    gitMonitor;
    containerManager;
    ui;
    webServer;
    constructor(config) {
        this.config = config;
        const dockerConfig = (0, docker_config_1.getDockerConfig)(config.dockerSocketPath);
        this.docker = new dockerode_1.default(dockerConfig);
        // Log if using Podman
        if ((0, docker_config_1.isPodman)(dockerConfig)) {
            console.log(chalk_1.default.blue("Detected Podman socket"));
        }
        this.git = (0, simple_git_1.simpleGit)();
        this.credentialManager = new credentials_1.CredentialManager();
        this.gitMonitor = new git_monitor_1.GitMonitor(this.git);
        this.containerManager = new container_1.ContainerManager(this.docker, config);
        this.ui = new ui_1.UIManager();
    }
    async run() {
        try {
            // Verify we're in a git repository
            await this.verifyGitRepo();
            // Check current branch
            const currentBranch = await this.git.branchLocal();
            console.log(chalk_1.default.blue(`Current branch: ${currentBranch.current}`));
            // Determine target branch based on config options (but don't checkout in host repo)
            let branchName = "";
            let prFetchRef = "";
            let remoteFetchRef = "";
            if (this.config.prNumber) {
                // Get PR branch name from GitHub but don't checkout locally
                console.log(chalk_1.default.blue(`Getting PR #${this.config.prNumber} info...`));
                try {
                    const { execSync } = require("child_process");
                    // Get PR info to find the actual branch name
                    const prInfo = execSync(`gh pr view ${this.config.prNumber} --json headRefName`, {
                        encoding: "utf-8",
                        cwd: process.cwd(),
                    });
                    const prData = JSON.parse(prInfo);
                    branchName = prData.headRefName;
                    prFetchRef = `pull/${this.config.prNumber}/head:${branchName}`;
                    console.log(chalk_1.default.blue(`PR #${this.config.prNumber} uses branch: ${branchName}`));
                    console.log(chalk_1.default.blue(`Will setup container with PR branch: ${branchName}`));
                }
                catch (error) {
                    console.error(chalk_1.default.red(`✗ Failed to get PR #${this.config.prNumber} info:`), error);
                    throw error;
                }
            }
            else if (this.config.remoteBranch) {
                // Parse remote branch but don't checkout locally
                console.log(chalk_1.default.blue(`Will setup container with remote branch: ${this.config.remoteBranch}`));
                try {
                    // Parse remote/branch format
                    const parts = this.config.remoteBranch.split("/");
                    if (parts.length < 2) {
                        throw new Error('Remote branch must be in format "remote/branch" (e.g., "origin/feature-branch")');
                    }
                    const remote = parts[0];
                    const branch = parts.slice(1).join("/");
                    console.log(chalk_1.default.blue(`Remote: ${remote}, Branch: ${branch}`));
                    branchName = branch;
                    remoteFetchRef = `${remote}/${branch}`;
                }
                catch (error) {
                    console.error(chalk_1.default.red(`✗ Failed to parse remote branch ${this.config.remoteBranch}:`), error);
                    throw error;
                }
            }
            else {
                // Use target branch from config or generate one
                branchName =
                    this.config.targetBranch ||
                        (() => {
                            const timestamp = new Date()
                                .toISOString()
                                .replace(/[:.]/g, "-")
                                .split("T")[0];
                            return `claude/${timestamp}-${Date.now()}`;
                        })();
                console.log(chalk_1.default.blue(`Will create branch in container: ${branchName}`));
            }
            // Discover credentials (optional - don't fail if not found)
            const credentials = await this.credentialManager.discover();
            // Prepare container environment
            const containerConfig = await this.prepareContainer(branchName, credentials, prFetchRef, remoteFetchRef);
            // Start container
            const containerId = await this.containerManager.start(containerConfig);
            console.log(chalk_1.default.green(`✓ Started container: ${containerId.substring(0, 12)}`));
            // Start monitoring for commits
            this.gitMonitor.on("commit", async (commit) => {
                await this.handleCommit(commit);
            });
            await this.gitMonitor.start(branchName);
            console.log(chalk_1.default.blue("✓ Git monitoring started"));
            // Always launch web UI
            this.webServer = new web_server_1.WebUIServer(this.docker);
            // Pass repo info to web server
            this.webServer.setRepoInfo(process.cwd(), branchName);
            const webUrl = await this.webServer.start();
            // Open browser to the web UI with container ID
            const fullUrl = `${webUrl}?container=${containerId}`;
            await this.webServer.openInBrowser(fullUrl);
            console.log(chalk_1.default.green(`\n✓ Web UI available at: ${fullUrl}`));
            console.log(chalk_1.default.yellow("Keep this terminal open to maintain the session"));
            // Keep the process running
            await new Promise(() => { }); // This will keep the process alive
        }
        catch (error) {
            console.error(chalk_1.default.red("Error:"), error);
            throw error;
        }
    }
    async verifyGitRepo() {
        const isRepo = await this.git.checkIsRepo();
        if (!isRepo) {
            throw new Error("Not a git repository. Please run claude-sandbox from within a git repository.");
        }
    }
    async prepareContainer(branchName, credentials, prFetchRef, remoteFetchRef) {
        const workDir = process.cwd();
        const repoName = path_1.default.basename(workDir);
        return {
            branchName,
            credentials,
            workDir,
            repoName,
            dockerImage: this.config.dockerImage || "claude-sandbox:latest",
            prFetchRef,
            remoteFetchRef,
        };
    }
    async handleCommit(commit) {
        // Show commit notification
        this.ui.showCommitNotification(commit);
        // Show diff
        const diff = await this.git.diff(["HEAD~1", "HEAD"]);
        this.ui.showDiff(diff);
        // Ask user what to do
        const action = await this.ui.askCommitAction();
        switch (action) {
            case "nothing":
                console.log(chalk_1.default.blue("Continuing..."));
                break;
            case "push":
                await this.pushBranch();
                break;
            case "push-pr":
                await this.pushBranchAndCreatePR();
                break;
            case "exit":
                await this.cleanup();
                process.exit(0);
        }
    }
    async pushBranch() {
        const currentBranch = await this.git.branchLocal();
        await this.git.push("origin", currentBranch.current);
        console.log(chalk_1.default.green(`✓ Pushed branch: ${currentBranch.current}`));
    }
    async pushBranchAndCreatePR() {
        await this.pushBranch();
        // Use gh CLI to create PR
        const { execSync } = require("child_process");
        try {
            execSync("gh pr create --fill", { stdio: "inherit" });
            console.log(chalk_1.default.green("✓ Created pull request"));
        }
        catch (error) {
            console.error(chalk_1.default.yellow("Could not create PR automatically. Please create it manually."));
        }
    }
    async cleanup() {
        await this.gitMonitor.stop();
        await this.containerManager.cleanup();
        if (this.webServer) {
            await this.webServer.stop();
        }
    }
}
exports.ClaudeSandbox = ClaudeSandbox;
__exportStar(require("./types"), exports);
//# sourceMappingURL=index.js.map