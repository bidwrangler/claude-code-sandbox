export interface ShadowRepoOptions {
    originalRepo: string;
    claudeBranch: string;
    sessionId: string;
}
export declare class ShadowRepository {
    private options;
    private basePath;
    private shadowPath;
    private initialized;
    private rsyncExcludeFile;
    constructor(options: ShadowRepoOptions, basePath?: string);
    initialize(): Promise<void>;
    private prepareRsyncRules;
    resetToContainerBranch(containerId: string): Promise<void>;
    syncFromContainer(containerId: string, containerPath?: string): Promise<void>;
    private checkRsyncInContainer;
    private syncWithRsync;
    private syncWithDockerCp;
    getChanges(): Promise<{
        hasChanges: boolean;
        summary: string;
    }>;
    showDiff(): Promise<void>;
    cleanup(): Promise<void>;
    getPath(): string;
}
//# sourceMappingURL=shadow-repository.d.ts.map