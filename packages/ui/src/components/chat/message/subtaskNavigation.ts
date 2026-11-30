export const shouldNavigateSubtaskInPlace = (
    canHostPanel: boolean,
    isMobile: boolean,
    isHybridTablet: boolean,
    isVSCodeRuntime: boolean,
): boolean => {
    return !canHostPanel || (isMobile && !isHybridTablet) || isVSCodeRuntime;
};
