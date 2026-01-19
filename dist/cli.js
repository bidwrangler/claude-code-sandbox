#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const chalk_1 = __importDefault(require("chalk"));
const inquirer_1 = __importDefault(require("inquirer"));
const dockerode_1 = __importDefault(require("dockerode"));
const index_1 = require("./index");
const config_1 = require("./config");
const web_server_1 = require("./web-server");
const docker_config_1 = require("./docker-config");
const ora_1 = __importDefault(require("ora"));
// Initialize Docker with config - will be updated after loading config if needed
let dockerConfig = (0, docker_config_1.getDockerConfig)();
let docker = new dockerode_1.default(dockerConfig);
const program = new commander_1.Command();
// Helper function to reinitialize Docker with custom socket path
function reinitializeDocker(socketPath) {
    if (socketPath) {
        dockerConfig = (0, docker_config_1.getDockerConfig)(socketPath);
        docker = new dockerode_1.default(dockerConfig);
        // Log if using Podman
        if ((0, docker_config_1.isPodman)(dockerConfig)) {
            console.log(chalk_1.default.blue("Detected Podman socket"));
        }
    }
}
// Helper to ensure Docker is initialized with config
async function ensureDockerConfig() {
    try {
        const config = await (0, config_1.loadConfig)("./claude-sandbox.config.json");
        reinitializeDocker(config.dockerSocketPath);
    }
    catch (error) {
        // Config loading failed, continue with default Docker config
    }
}
// Helper function to get Claude Sandbox containers
async function getClaudeSandboxContainers() {
    const containers = await docker.listContainers({ all: true });
    return containers.filter((c) => c.Names.some((name) => name.includes("claude-code-sandbox")));
}
// Helper function to select a container interactively
async function selectContainer(containers) {
    if (containers.length === 0) {
        console.log(chalk_1.default.yellow("No Claude Sandbox containers found."));
        return null;
    }
    const choices = containers.map((c) => ({
        name: `${c.Names[0].substring(1)} - ${c.State} (${c.Status})`,
        value: c.Id,
        short: c.Id.substring(0, 12),
    }));
    const { containerId } = await inquirer_1.default.prompt([
        {
            type: "list",
            name: "containerId",
            message: "Select a container:",
            choices,
        },
    ]);
    return containerId;
}
program
    .name("claude-sandbox")
    .description("Run Claude Code in isolated Docker containers")
    .version("0.1.0");
// Default command (always web UI)
program
    .option("--shell <shell>", "Start with 'claude' or 'bash' shell", /^(claude|bash)$/i)
    .action(async (options) => {
    console.log(chalk_1.default.blue("🚀 Starting Claude Sandbox..."));
    const config = await (0, config_1.loadConfig)("./claude-sandbox.config.json");
    config.includeUntracked = false;
    if (options.shell) {
        config.defaultShell = options.shell.toLowerCase();
    }
    const sandbox = new index_1.ClaudeSandbox(config);
    await sandbox.run();
});
// Start command - explicitly start a new container
program
    .command("start")
    .description("Start a new Claude Sandbox container")
    .option("-c, --config <path>", "Configuration file", "./claude-sandbox.config.json")
    .option("-n, --name <name>", "Container name prefix")
    .option("--no-push", "Disable automatic branch pushing")
    .option("--no-create-pr", "Disable automatic PR creation")
    .option("--include-untracked", "Include untracked files when copying to container")
    .option("-b, --branch <branch>", "Switch to specific branch on container start (creates if doesn't exist)")
    .option("--remote-branch <branch>", "Checkout a remote branch (e.g., origin/feature-branch)")
    .option("--pr <number>", "Checkout a specific PR by number")
    .option("--shell <shell>", "Start with 'claude' or 'bash' shell", /^(claude|bash)$/i)
    .action(async (options) => {
    console.log(chalk_1.default.blue("🚀 Starting new Claude Sandbox container..."));
    const config = await (0, config_1.loadConfig)(options.config);
    config.containerPrefix = options.name || config.containerPrefix;
    config.autoPush = options.push !== false;
    config.autoCreatePR = options.createPr !== false;
    config.includeUntracked = options.includeUntracked || false;
    config.targetBranch = options.branch;
    config.remoteBranch = options.remoteBranch;
    config.prNumber = options.pr;
    if (options.shell) {
        config.defaultShell = options.shell.toLowerCase();
    }
    const sandbox = new index_1.ClaudeSandbox(config);
    await sandbox.run();
});
// Attach command - attach to existing container
program
    .command("attach [container-id]")
    .description("Attach to an existing Claude Sandbox container")
    .action(async (containerId) => {
    await ensureDockerConfig();
    const spinner = (0, ora_1.default)("Looking for containers...").start();
    try {
        let targetContainerId = containerId;
        // If no container ID provided, show selection UI
        if (!targetContainerId) {
            spinner.stop();
            const containers = await getClaudeSandboxContainers();
            targetContainerId = await selectContainer(containers);
            if (!targetContainerId) {
                console.log(chalk_1.default.red("No container selected."));
                process.exit(1);
            }
        }
        spinner.text = "Launching web UI...";
        // Always launch web UI
        const webServer = new web_server_1.WebUIServer(docker);
        const url = await webServer.start();
        const fullUrl = `${url}?container=${targetContainerId}`;
        spinner.succeed(chalk_1.default.green(`Web UI available at: ${fullUrl}`));
        await webServer.openInBrowser(fullUrl);
        console.log(chalk_1.default.yellow("Keep this terminal open to maintain the session"));
        // Keep process running
        await new Promise(() => { });
    }
    catch (error) {
        spinner.fail(chalk_1.default.red(`Failed: ${error.message}`));
        process.exit(1);
    }
});
// List command - list all Claude Sandbox containers
program
    .command("list")
    .alias("ls")
    .description("List all Claude Sandbox containers")
    .option("-a, --all", "Show all containers (including stopped)")
    .action(async (options) => {
    await ensureDockerConfig();
    const spinner = (0, ora_1.default)("Fetching containers...").start();
    try {
        const containers = await docker.listContainers({ all: options.all });
        const claudeContainers = containers.filter((c) => c.Names.some((name) => name.includes("claude-code-sandbox")));
        spinner.stop();
        if (claudeContainers.length === 0) {
            console.log(chalk_1.default.yellow("No Claude Sandbox containers found."));
            return;
        }
        console.log(chalk_1.default.blue(`Found ${claudeContainers.length} Claude Sandbox container(s):\n`));
        claudeContainers.forEach((c) => {
            const name = c.Names[0].substring(1);
            const id = c.Id.substring(0, 12);
            const state = c.State === "running" ? chalk_1.default.green(c.State) : chalk_1.default.gray(c.State);
            const status = c.Status;
            console.log(`${chalk_1.default.cyan(id)} - ${name} - ${state} - ${status}`);
        });
    }
    catch (error) {
        spinner.fail(chalk_1.default.red(`Failed: ${error.message}`));
        process.exit(1);
    }
});
// Stop command - stop Claude Sandbox containers
program
    .command("stop [container-id]")
    .description("Stop Claude Sandbox container(s)")
    .option("-a, --all", "Stop all Claude Sandbox containers")
    .action(async (containerId, options) => {
    await ensureDockerConfig();
    const spinner = (0, ora_1.default)("Stopping containers...").start();
    try {
        if (options.all) {
            // Stop all Claude Sandbox containers
            const containers = await getClaudeSandboxContainers();
            const runningContainers = containers.filter((c) => c.State === "running");
            if (runningContainers.length === 0) {
                spinner.info("No running Claude Sandbox containers found.");
                return;
            }
            for (const c of runningContainers) {
                const container = docker.getContainer(c.Id);
                await container.stop();
                spinner.text = `Stopped ${c.Id.substring(0, 12)}`;
            }
            spinner.succeed(`Stopped ${runningContainers.length} container(s)`);
        }
        else {
            // Stop specific container
            let targetContainerId = containerId;
            if (!targetContainerId) {
                spinner.stop();
                const containers = await getClaudeSandboxContainers();
                const runningContainers = containers.filter((c) => c.State === "running");
                targetContainerId = await selectContainer(runningContainers);
                if (!targetContainerId) {
                    console.log(chalk_1.default.red("No container selected."));
                    process.exit(1);
                }
                spinner.start();
            }
            const container = docker.getContainer(targetContainerId);
            await container.stop();
            spinner.succeed(`Stopped container ${targetContainerId.substring(0, 12)}`);
        }
    }
    catch (error) {
        spinner.fail(chalk_1.default.red(`Failed: ${error.message}`));
        process.exit(1);
    }
});
// Logs command - view container logs
program
    .command("logs [container-id]")
    .description("View logs from a Claude Sandbox container")
    .option("-f, --follow", "Follow log output")
    .option("-n, --tail <lines>", "Number of lines to show from the end", "50")
    .action(async (containerId, options) => {
    try {
        await ensureDockerConfig();
        let targetContainerId = containerId;
        if (!targetContainerId) {
            const containers = await getClaudeSandboxContainers();
            targetContainerId = await selectContainer(containers);
            if (!targetContainerId) {
                console.log(chalk_1.default.red("No container selected."));
                process.exit(1);
            }
        }
        const container = docker.getContainer(targetContainerId);
        const logStream = await container.logs({
            stdout: true,
            stderr: true,
            follow: options.follow,
            tail: parseInt(options.tail),
        });
        // Docker logs come with headers, we need to parse them
        container.modem.demuxStream(logStream, process.stdout, process.stderr);
        if (options.follow) {
            console.log(chalk_1.default.gray("Following logs... Press Ctrl+C to exit"));
        }
    }
    catch (error) {
        console.error(chalk_1.default.red(`Failed: ${error.message}`));
        process.exit(1);
    }
});
// Clean command - remove stopped containers
program
    .command("clean")
    .description("Remove all stopped Claude Sandbox containers")
    .option("-f, --force", "Remove all containers (including running)")
    .action(async (options) => {
    await ensureDockerConfig();
    const spinner = (0, ora_1.default)("Cleaning up containers...").start();
    try {
        const containers = await getClaudeSandboxContainers();
        const targetContainers = options.force
            ? containers
            : containers.filter((c) => c.State !== "running");
        if (targetContainers.length === 0) {
            spinner.info("No containers to clean up.");
            return;
        }
        for (const c of targetContainers) {
            const container = docker.getContainer(c.Id);
            if (c.State === "running" && options.force) {
                await container.stop();
            }
            await container.remove();
            spinner.text = `Removed ${c.Id.substring(0, 12)}`;
        }
        spinner.succeed(`Cleaned up ${targetContainers.length} container(s)`);
    }
    catch (error) {
        spinner.fail(chalk_1.default.red(`Failed: ${error.message}`));
        process.exit(1);
    }
});
// Purge command - stop and remove all containers
program
    .command("purge")
    .description("Stop and remove all Claude Sandbox containers")
    .option("-y, --yes", "Skip confirmation prompt")
    .action(async (options) => {
    try {
        await ensureDockerConfig();
        const containers = await getClaudeSandboxContainers();
        if (containers.length === 0) {
            console.log(chalk_1.default.yellow("No Claude Sandbox containers found."));
            return;
        }
        // Show what will be removed
        console.log(chalk_1.default.yellow(`Found ${containers.length} Claude Sandbox container(s):`));
        containers.forEach((c) => {
            console.log(`  ${c.Id.substring(0, 12)} - ${c.Names[0].replace("/", "")} - ${c.State}`);
        });
        // Confirm unless -y flag is used
        if (!options.yes) {
            const { confirm } = await inquirer_1.default.prompt([
                {
                    type: "confirm",
                    name: "confirm",
                    message: "Are you sure you want to stop and remove all containers?",
                    default: false,
                },
            ]);
            if (!confirm) {
                console.log(chalk_1.default.gray("Purge cancelled."));
                return;
            }
        }
        const spinner = (0, ora_1.default)("Purging containers...").start();
        let removed = 0;
        for (const c of containers) {
            try {
                const container = docker.getContainer(c.Id);
                spinner.text = `Stopping ${c.Id.substring(0, 12)}...`;
                if (c.State === "running") {
                    await container.stop({ t: 5 }); // 5 second timeout
                }
                spinner.text = `Removing ${c.Id.substring(0, 12)}...`;
                await container.remove();
                removed++;
            }
            catch (error) {
                spinner.warn(`Failed to remove ${c.Id.substring(0, 12)}: ${error.message}`);
            }
        }
        if (removed === containers.length) {
            spinner.succeed(chalk_1.default.green(`✓ Purged all ${removed} container(s)`));
        }
        else {
            spinner.warn(chalk_1.default.yellow(`Purged ${removed} of ${containers.length} container(s)`));
        }
    }
    catch (error) {
        console.error(chalk_1.default.red(`Purge failed: ${error.message}`));
        process.exit(1);
    }
});
// Config command - show configuration
program
    .command("config")
    .description("Show current configuration")
    .option("-p, --path <path>", "Configuration file path", "./claude-sandbox.config.json")
    .action(async (options) => {
    try {
        const config = await (0, config_1.loadConfig)(options.path);
        console.log(chalk_1.default.blue("Current configuration:"));
        console.log(JSON.stringify(config, null, 2));
    }
    catch (error) {
        console.error(chalk_1.default.red(`Failed to load config: ${error.message}`));
        process.exit(1);
    }
});
program.parse();
//# sourceMappingURL=cli.js.map