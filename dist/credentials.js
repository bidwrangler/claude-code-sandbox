"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CredentialManager = void 0;
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const child_process_1 = require("child_process");
const chalk_1 = __importDefault(require("chalk"));
class CredentialManager {
    async discover() {
        const credentials = {};
        // Discover Claude credentials (optional)
        try {
            credentials.claude = await this.discoverClaudeCredentials();
        }
        catch {
            // Claude credentials are optional - user can set them in the container
            console.log(chalk_1.default.yellow("No Claude credentials found on host. You can set them in the container."));
        }
        // Discover GitHub credentials
        credentials.github = await this.discoverGitHubCredentials();
        return credentials;
    }
    async discoverClaudeCredentials() {
        // Check environment variables
        if (process.env.ANTHROPIC_API_KEY) {
            return {
                type: "api_key",
                value: process.env.ANTHROPIC_API_KEY,
            };
        }
        // Check for ~/.claude.json configuration
        try {
            const claudeConfigPath = path_1.default.join(os_1.default.homedir(), ".claude.json");
            const configContent = await promises_1.default.readFile(claudeConfigPath, "utf-8");
            const config = JSON.parse(configContent);
            if (config.api_key) {
                return {
                    type: "api_key",
                    value: config.api_key,
                };
            }
        }
        catch {
            // File doesn't exist or is invalid, continue checking other sources
        }
        // Check for Bedrock configuration
        if (process.env.CLAUDE_CODE_USE_BEDROCK === "1") {
            return {
                type: "bedrock",
                value: "bedrock",
                region: process.env.AWS_REGION || "us-east-1",
            };
        }
        // Check for Vertex configuration
        if (process.env.CLAUDE_CODE_USE_VERTEX === "1") {
            return {
                type: "vertex",
                value: "vertex",
                project: process.env.GOOGLE_CLOUD_PROJECT,
            };
        }
        // Try to find OAuth tokens (Claude Max)
        const oauthToken = await this.findOAuthToken();
        if (oauthToken) {
            return {
                type: "oauth",
                value: oauthToken,
            };
        }
        throw new Error("No Claude credentials found. Please set ANTHROPIC_API_KEY or create ~/.claude.json with your API key.");
    }
    async findOAuthToken() {
        // Check common locations for Claude OAuth tokens
        const possiblePaths = [
            path_1.default.join(os_1.default.homedir(), ".claude", "auth.json"),
            path_1.default.join(os_1.default.homedir(), "Library", "Application Support", "Claude", "auth.json"),
            path_1.default.join(os_1.default.homedir(), ".config", "claude", "auth.json"),
        ];
        for (const authPath of possiblePaths) {
            try {
                const content = await promises_1.default.readFile(authPath, "utf-8");
                const auth = JSON.parse(content);
                if (auth.access_token) {
                    return auth.access_token;
                }
            }
            catch {
                // Continue checking other paths
            }
        }
        // Try to get from system keychain (macOS)
        if (process.platform === "darwin") {
            try {
                const token = (0, child_process_1.execSync)('security find-generic-password -s "claude-auth" -w 2>/dev/null', {
                    encoding: "utf-8",
                }).trim();
                if (token)
                    return token;
            }
            catch {
                // Keychain access failed
            }
        }
        return null;
    }
    async discoverGitHubCredentials() {
        const github = {};
        // Check for GitHub token in environment
        if (process.env.GITHUB_TOKEN) {
            github.token = process.env.GITHUB_TOKEN;
        }
        else if (process.env.GH_TOKEN) {
            github.token = process.env.GH_TOKEN;
        }
        else {
            // Try to get from gh CLI
            try {
                const token = (0, child_process_1.execSync)("gh auth token 2>/dev/null", {
                    encoding: "utf-8",
                }).trim();
                if (token)
                    github.token = token;
            }
            catch {
                // gh CLI not available or not authenticated
            }
        }
        // Get git config
        try {
            const gitConfig = await promises_1.default.readFile(path_1.default.join(os_1.default.homedir(), ".gitconfig"), "utf-8");
            github.gitConfig = gitConfig;
        }
        catch {
            // No git config found
        }
        return github;
    }
}
exports.CredentialManager = CredentialManager;
//# sourceMappingURL=credentials.js.map