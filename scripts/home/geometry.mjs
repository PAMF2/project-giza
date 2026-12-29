// Feed the same heights and shaft paths to the static illustration and the interactive lab.
import { H, R, levels } from "../../twin/model.js";
import { channels } from "../../twin/shafts.js";
import { horizontal } from "../../twin/routes.js";
import { roof, floor } from "../../twin/plate.js";
console.log(JSON.stringify({ H, R, levels, channels, horizontal, roof, floor }));
