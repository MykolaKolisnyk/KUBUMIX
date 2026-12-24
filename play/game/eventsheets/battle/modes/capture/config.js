// Захоплення: власні правила конфігурації, карти й оформлення вступу.
'use strict';
registerGameMode(2, {
  "config": {
    "name": "Capture",
    "desc": "4 TEAMS, CONTROL SECTORS, 500 POINTS",
    "limit": 500,
    "teams": 4
  },
  "labels": [
    "CAPTURE",
    "ЗАХОПЛЕННЯ"
  ],
  "maps": [
    2,
    3,
    6,
    10,
    24,
    32,
    39,
    40,
    44
  ],
  "waiting": ["PREPARING TO CAPTURE", "ПІДГОТОВКА ДО ЗАХОПЛЕННЯ"],
  "countdown": ["CAPTURE STARTS IN", "ПОЧАТОК ЗАХОПЛЕННЯ ЧЕРЕЗ"],
  "intro": [
    "ЗАХВАТ",
    "Захопіть та утримуйте контрольні сектори.",
    "CAPTURE",
    "Capture and hold control sectors.",
    "2"
  ]
});
