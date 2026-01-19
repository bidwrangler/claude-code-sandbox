"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadConfig = loadConfig;
exports.saveConfig = saveConfig;
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const DEFAULT_CONFIG = {
    dockerImage: "claude-code-sandbox:latest",
    autoPush: true,
    autoCreatePR: true,
    autoStartClaude: true,
    defaultShell: "claude", // Default to Claude mode for backward compatibility
    claudeConfigPath: path_1.default.join(os_1.default.homedir(), ".claude.json"),
    setupCommands: [], // Example: ["npm install", "pip install -r requirements.txt"]
    allowedTools: ["*"], // All tools allowed in sandbox
    includeUntracked: false, // Don't include untracked files by default
    // maxThinkingTokens: 100000,
    // bashTimeout: 600000, // 10 minutes
};
async function loadConfig(configPath) {
    try {
        const fullPath = path_1.default.resolve(configPath);
        const configContent = await promises_1.default.readFile(fullPath, "utf-8");
        const userConfig = JSON.parse(configContent);
        // Merge with defaults
        return {
            ...DEFAULT_CONFIG,
            ...userConfig,
        };
    }
    catch (error) {
        // Config file not found or invalid, use defaults
        return DEFAULT_CONFIG;
    }
}
async function saveConfig(config, configPath) {
    const fullPath = path_1.default.resolve(configPath);
    await promises_1.default.writeFile(fullPath, JSON.stringify(config, null, 2));
}
//# sourceMappingURL=config.js.map