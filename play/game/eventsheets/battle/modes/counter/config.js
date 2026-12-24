// Контра: власні правила конфігурації, карти й оформлення вступу.
'use strict';
registerGameMode(0, {
  "config": {
    "name": "Counter",
    "desc": "2 TEAMS, 250 KILLS",
    "limit": 250,
    "teams": 2
  },
  "labels": [
    "COUNTER",
    "КОНТРА"
  ],
  "maps": [
    4,
    9,
    11,
    12,
    14,
    18,
    19,
    20,
    27,
    36,
    42,
    45,
    46,
    52,
    53,
    54
  ],
  "waiting": ["WAITING FOR PLAYERS", "ОЧІКУВАННЯ ГРАВЦІВ"],
  "countdown": ["MATCH STARTS IN", "ПОЧАТОК ГРИ ЧЕРЕЗ"],
  "intro": [
    "КОНТРА",
    "Знищуйте противників.",
    "COUNTER",
    "Eliminate opponents.",
    "0"
  ]
});
