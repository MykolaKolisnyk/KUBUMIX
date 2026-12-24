// Виживання: власні правила конфігурації, карти й оформлення вступу.
'use strict';
registerGameMode(3, {
  "config": {
    "name": "Survival",
    "desc": "SURVIVE WAVES OF ZOMBIES",
    "limit": 0,
    "teams": 2
  },
  "labels": [
    "SURVIVAL",
    "ВИЖИВАННЯ"
  ],
  "maps": [
    13,
    22,
    29,
    31,
    34,
    47,
    48
  ],
  "waiting": ["ASSEMBLING TEAM", "ЗБІР КОМАНДИ"],
  "countdown": ["MATCH STARTS IN", "ПОЧАТОК ГРИ ЧЕРЕЗ"],
  "intro": [
    "ВИЖИВАННЯ",
    "Відбивайте хвилі зомбі та виживайте.",
    "SURVIVAL",
    "Fight off zombie waves and survive.",
    "3"
  ]
});
