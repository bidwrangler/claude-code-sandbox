import Docker from "dockerode";
export declare class WebUIServer {
    private app;
    private httpServer;
    private io;
    private docker;
    private sessions;
    private port;
    constructor(docker: Docker);
    private setupRoutes;
    private setupSocketHandlers;
    start(): Promise<string>;
    stop(): Promise<void>;
    openInBrowser(url: string): Promise<void>;
}
//# sourceMappingURL=web-server-attach.d.ts.map