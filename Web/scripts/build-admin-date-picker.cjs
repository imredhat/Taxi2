// Uses existing installed dependencies, bundles locally (no runtime CDN).
const path=require('node:path');
require('esbuild').build({entryPoints:[path.join(__dirname,'admin-date-picker.entry.mjs')],outfile:path.resolve(__dirname,'../../Backend/public/cms/date-picker.bundle.js'),bundle:true,minify:true,format:'iife',platform:'browser',target:['es2020'],legalComments:'eof',define:{'process.env.NODE_ENV':'"production"',__VUE_OPTIONS_API__:'true',__VUE_PROD_DEVTOOLS__:'false',__VUE_PROD_HYDRATION_MISMATCH_DETAILS__:'false'}}).catch(e=>{console.error(e);process.exitCode=1;});
