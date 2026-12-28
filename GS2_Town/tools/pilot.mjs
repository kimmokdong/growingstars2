import {resolve} from 'node:path'
process.env.GS2_PORT||='5838'
process.env.GS2_FIELD_FILE=resolve('evidence/map-pilot/field-test.json')
process.argv.push('--dev','--pilot8')
await import('../server/main.mjs')
