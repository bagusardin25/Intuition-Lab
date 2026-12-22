/** "1 prediction", "2 predictions", "2 masses" */
export const count = (n: number, noun: string, plural = `${noun}s`) => `${n} ${n === 1 ? noun : plural}`;
