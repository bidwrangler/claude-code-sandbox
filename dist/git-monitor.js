"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitMonitor = void 0;
const events_1 = require("events");
const chokidar_1 = __importDefault(require("chokidar"));
const path_1 = __importDefault(require("path"));
class GitMonitor extends events_1.EventEmitter {
    git;
    watcher = null;
    lastCommitHash = "";
    monitoring = false;
    constructor(git) {
        super();
        this.git = git;
    }
    async start(_branchName) {
        this.monitoring = true;
        // Get initial commit hash
        const log = await this.git.log({ maxCount: 1 });
        this.lastCommitHash = log.latest?.hash || "";
        // Only watch if we're monitoring the host (for now we'll disable this)
        // TODO: This should watch the container's git directory instead
        console.log("Note: Git monitoring is currently disabled for container isolation");
        return;
        // Watch .git directory for changes
        const gitDir = path_1.default.join(process.cwd(), ".git");
        this.watcher = chokidar_1.default.watch(gitDir, {
            persistent: true,
            ignoreInitial: true,
            depth: 2,
        });
        this.watcher.on("change", async (filepath) => {
            if (!this.monitoring)
                return;
            // Check if there's a new commit
            if (filepath.includes("refs/heads") || filepath.includes("logs/HEAD")) {
                await this.checkForNewCommit();
            }
        });
        // Also poll periodically as backup
        this.startPolling();
    }
    async stop() {
        this.monitoring = false;
        if (this.watcher) {
            await this.watcher.close();
            this.watcher = null;
        }
    }
    async checkForNewCommit() {
        try {
            const log = await this.git.log({ maxCount: 1 });
            const latestHash = log.latest?.hash || "";
            if (latestHash && latestHash !== this.lastCommitHash) {
                this.lastCommitHash = latestHash;
                // Get commit details
                const commit = await this.getCommitInfo(latestHash);
                this.emit("commit", commit);
            }
        }
        catch (error) {
            console.error("Error checking for new commit:", error);
        }
    }
    async getCommitInfo(hash) {
        const log = await this.git.log({ from: hash, to: hash, maxCount: 1 });
        const commit = log.latest;
        // Get list of changed files
        const diff = await this.git.diffSummary([`${hash}~1`, hash]);
        const files = diff.files.map((f) => f.file);
        return {
            hash: commit.hash,
            author: commit.author_name,
            date: commit.date,
            message: commit.message,
            files,
        };
    }
    startPolling() {
        const pollInterval = setInterval(async () => {
            if (!this.monitoring) {
                clearInterval(pollInterval);
                return;
            }
            await this.checkForNewCommit();
        }, 2000); // Poll every 2 seconds
    }
}
exports.GitMonitor = GitMonitor;
//# sourceMappingURL=git-monitor.js.map