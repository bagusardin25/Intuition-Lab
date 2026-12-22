// npm run study -> evidence/study.json
// Totals of the test with real people (/lab?study=1). The files that people send are kept in _private/study and are never
// committed: only totals are written here, no sentence and no code. Trial runs are shown, but not counted.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { counted, studyFile, summarise, type StudyFile } from "@/lib/study/summary";

const FROM = "_private/study";
const TO = "evidence/study.json";

function read(name: string): StudyFile {
  try {
    // a file made from pasted text can start with a byte order mark
    return studyFile.parse(JSON.parse(readFileSync(`${FROM}/${name}`, "utf8").replace(/^\uFEFF/, "")));
  } catch (cause) {
    throw new Error(`${FROM}/${name} is damaged, or did not come from the lab. ${TO} was not changed.`, { cause });
  }
}

const files = (existsSync(FROM) ? readdirSync(FROM) : []).filter((name) => name.endsWith(".json")).map(read);
const people = counted(files);
const trials = files.filter((f) => f.trial);
const summary = summarise(people);

const report = { generatedAt: new Date().toISOString(), command: "npm run study", ...summary };
writeFileSync(TO, `${JSON.stringify(report, (_, v) => (typeof v === "number" && !Number.isInteger(v) ? Number(v.toFixed(5)) : v), 2)}\n`);

console.log(`${files.length} files: ${people.length} people counted, ${trials.length} trial runs and ${files.length - trials.length - people.length} older copies left out.`);
console.dir(summary, { depth: null });
if (trials.length > 0) {
  console.log("\nTrial runs, not counted:");
  console.dir(summarise(trials), { depth: null });
}
