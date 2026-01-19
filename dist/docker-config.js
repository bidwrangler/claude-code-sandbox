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
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDockerConfig = getDockerConfig;
exports.isPodman = isPodman;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
/**
 * Detects whether Docker or Podman is available and returns appropriate configuration
 * @param customSocketPath - Optional custom socket path from configuration
 */
function getDockerConfig(customSocketPath) {
    // Allow override via environment variable
    if (process.env.DOCKER_HOST) {
        return {}; // dockerode will use DOCKER_HOST automatically
    }
    // Use custom socket path if provided
    if (customSocketPath) {
        return { socketPath: customSocketPath };
    }
    // Common socket paths to check
    const socketPaths = [
        // Docker socket paths
        "/var/run/docker.sock",
        // Podman rootless socket paths
        process.env.XDG_RUNTIME_DIR &&
            path.join(process.env.XDG_RUNTIME_DIR, "podman", "podman.sock"),
        `/run/user/${process.getuid?.() || 1000}/podman/podman.sock`,
        // Podman root socket path
        "/run/podman/podman.sock",
    ].filter(Boolean);
    // Check each socket path
    for (const socketPath of socketPaths) {
        try {
            if (fs.existsSync(socketPath)) {
                const stats = fs.statSync(socketPath);
                if (stats.isSocket()) {
                    return { socketPath };
                }
            }
        }
        catch (error) {
            // Socket might exist but not be accessible, continue checking
            continue;
        }
    }
    // No socket found, return empty config and let dockerode use its defaults
    return {};
}
/**
 * Checks if we're using Podman based on the socket path
 */
function isPodman(config) {
    return config.socketPath?.includes("podman") ?? false;
}
//# sourceMappingURL=docker-config.js.map