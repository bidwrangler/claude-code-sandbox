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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebUIServer = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const path_1 = __importDefault(require("path"));
const chalk_1 = __importDefault(require("chalk"));
class WebUIServer {
    app;
    httpServer;
    io;
    docker;
    sessions = new Map();
    port = 3456;
    constructor(docker) {
        this.docker = docker;
        this.app = (0, express_1.default)();
        this.httpServer = (0, http_1.createServer)(this.app);
        this.io = new socket_io_1.Server(this.httpServer, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"],
            },
        });
        this.setupRoutes();
        this.setupSocketHandlers();
    }
    setupRoutes() {
        // Serve static files
        this.app.use(express_1.default.static(path_1.default.join(__dirname, "../public")));
        // Health check endpoint
        this.app.get("/api/health", (_req, res) => {
            res.json({ status: "ok" });
        });
        // Container info endpoint
        this.app.get("/api/containers", async (_req, res) => {
            try {
                const containers = await this.docker.listContainers();
                const claudeContainers = containers.filter((c) => c.Names.some((name) => name.includes("claude-code-sandbox")));
                res.json(claudeContainers);
            }
            catch (error) {
                res.status(500).json({ error: "Failed to list containers" });
            }
        });
    }
    setupSocketHandlers() {
        this.io.on("connection", (socket) => {
            console.log(chalk_1.default.blue("✓ Client connected to web UI"));
            socket.on("attach", async (data) => {
                const { containerId } = data;
                try {
                    const container = this.docker.getContainer(containerId);
                    // Check if we already have a session for this container
                    let session = this.sessions.get(containerId);
                    if (!session || !session.stream) {
                        // Attach to the container's main process
                        console.log(chalk_1.default.blue("Attaching to container..."));
                        const stream = await container.attach({
                            stream: true,
                            stdin: true,
                            stdout: true,
                            stderr: true,
                            hijack: true,
                        });
                        session = {
                            containerId,
                            stream,
                            connectedSockets: new Set([socket.id]),
                        };
                        this.sessions.set(containerId, session);
                        // Set up stream handlers
                        stream.on("data", (chunk) => {
                            // Docker attach streams don't have the same header format as exec
                            // Just forward the data as-is
                            if (chunk.length > 0) {
                                for (const socketId of session.connectedSockets) {
                                    const connectedSocket = this.io.sockets.sockets.get(socketId);
                                    if (connectedSocket) {
                                        connectedSocket.emit("output", new Uint8Array(chunk));
                                    }
                                }
                            }
                        });
                        stream.on("error", (err) => {
                            console.error(chalk_1.default.red("Stream error:"), err);
                            for (const socketId of session.connectedSockets) {
                                const connectedSocket = this.io.sockets.sockets.get(socketId);
                                if (connectedSocket) {
                                    connectedSocket.emit("error", { message: err.message });
                                }
                            }
                        });
                        stream.on("end", () => {
                            for (const socketId of session.connectedSockets) {
                                const connectedSocket = this.io.sockets.sockets.get(socketId);
                                if (connectedSocket) {
                                    connectedSocket.emit("container-disconnected");
                                }
                            }
                            this.sessions.delete(containerId);
                        });
                        console.log(chalk_1.default.green("Attached to container"));
                    }
                    else {
                        // Add this socket to the existing session
                        console.log(chalk_1.default.blue("Reconnecting to existing session"));
                        session.connectedSockets.add(socket.id);
                    }
                    // Confirm attachment
                    socket.emit("attached", { containerId });
                    // Container attach doesn't support resize like exec does
                    // But we can try to send a resize sequence through stdin
                    if (data.cols && data.rows) {
                        setTimeout(() => {
                            // Send terminal resize escape sequence
                            const resizeSeq = `\x1b[8;${data.rows};${data.cols}t`;
                            if (session && session.stream) {
                                session.stream.write(resizeSeq);
                            }
                        }, 100);
                    }
                }
                catch (error) {
                    console.error(chalk_1.default.red("Failed to attach to container:"), error);
                    socket.emit("error", { message: error.message });
                }
            });
            socket.on("resize", async (data) => {
                const { cols, rows } = data;
                // Find which session this socket belongs to
                for (const [, session] of this.sessions) {
                    if (session.connectedSockets.has(socket.id) && session.stream) {
                        // Send resize escape sequence
                        const resizeSeq = `\x1b[8;${rows};${cols}t`;
                        session.stream.write(resizeSeq);
                        break;
                    }
                }
            });
            socket.on("input", (data) => {
                // Find which session this socket belongs to
                for (const [, session] of this.sessions) {
                    if (session.connectedSockets.has(socket.id) && session.stream) {
                        session.stream.write(data);
                        break;
                    }
                }
            });
            socket.on("disconnect", () => {
                console.log(chalk_1.default.yellow("Client disconnected from web UI"));
                // Remove socket from all sessions but don't close the stream
                for (const [, session] of this.sessions) {
                    session.connectedSockets.delete(socket.id);
                }
            });
        });
    }
    async start() {
        return new Promise((resolve, reject) => {
            this.httpServer.listen(this.port, () => {
                const url = `http://localhost:${this.port}`;
                console.log(chalk_1.default.green(`✓ Web UI server started at ${url}`));
                resolve(url);
            });
            this.httpServer.on("error", (err) => {
                if (err.code === "EADDRINUSE") {
                    this.port++;
                    this.httpServer.listen(this.port, () => {
                        const url = `http://localhost:${this.port}`;
                        console.log(chalk_1.default.green(`✓ Web UI server started at ${url}`));
                        resolve(url);
                    });
                }
                else {
                    reject(err);
                }
            });
        });
    }
    async stop() {
        // Clean up all sessions
        for (const [, session] of this.sessions) {
            if (session.stream) {
                session.stream.end();
            }
        }
        this.sessions.clear();
        // Close socket.io connections
        this.io.close();
        // Close HTTP server
        return new Promise((resolve) => {
            this.httpServer.close(() => {
                console.log(chalk_1.default.yellow("Web UI server stopped"));
                resolve();
            });
        });
    }
    async openInBrowser(url) {
        try {
            const open = (await Promise.resolve().then(() => __importStar(require("open")))).default;
            await open(url);
            console.log(chalk_1.default.blue("✓ Opened browser"));
        }
        catch (error) {
            console.log(chalk_1.default.yellow("Could not open browser automatically"));
            console.log(chalk_1.default.yellow(`Please open ${url} in your browser`));
        }
    }
}
exports.WebUIServer = WebUIServer;
//# sourceMappingURL=web-server-attach.js.map