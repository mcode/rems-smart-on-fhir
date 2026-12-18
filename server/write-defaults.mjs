import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { publicSettings } from './settings.mjs';

const defaults = parse(readFileSync('.env'));
writeFileSync('public-defaults.json', JSON.stringify(publicSettings(defaults)));
