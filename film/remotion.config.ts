import {Config} from '@remotion/cli/config'
import fs from 'node:fs'
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if(fs.existsSync(chrome))Config.setBrowserExecutable(chrome)
Config.setConcurrency(4)
Config.setOverwriteOutput(true)
Config.setVideoImageFormat('jpeg')
Config.setJpegQuality(97)
Config.setChromiumFlags({"disable-gpu":true,"disable-gpu-compositing":true,"disable-gpu-rasterization":true,"run-all-compositor-stages-before-draw":true})
