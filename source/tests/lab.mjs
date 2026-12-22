import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const head = readFileSync("tests/shots.mjs", "utf8");
