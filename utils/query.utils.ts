//guery time utils
export function measureExecutionTime<T>(
    fn: () => T,
    label: string = 'Function'
): T {
    const start = performance.now();
    const result = fn();
    const end = performance.now();
    console.log(`[${label}] execution time: ${(end - start).toFixed(2)}ms`);
    return result;
}

export async function measureAsyncExecutionTime<T>(
    fn: () => Promise<T>,
    label: string = 'Async Function'
): Promise<T> {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    console.log(`${label} execution time: ${(end - start).toFixed(2)}ms`);
    return result;
}