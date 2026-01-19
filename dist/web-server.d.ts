import Docker from "dockerode";
export declare class WebUIServer {
    private app;
    private httpServer;
    private io;
    private docker;
    private sessions;
    private port;
    private shadowRepos;
    private syncInProgress;
    private originalRepo;
    private currentBranch;
    private fileWatchers;
    constructor(docker: Docker);
    private setupRoutes;
    private setupSocketHandlers;
    private performSync;
    private startContinuousMonitoring;
    private stopContinuousMonitoring;
    private calculateDiffStats;
    start(): Promise<string>;
    setRepoInfo(originalRepo: string, branch: string): void;
    stop(): Promise<void>;
    openInBrowser(url: string): Promise<void>;
}
//# sourceMappingURL=web-server.d.ts.map