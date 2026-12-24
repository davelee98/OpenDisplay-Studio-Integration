Shows the weather large enough to read from across the room: the temperature, the icon of the
condition, its name, and the lowest and highest temperature of today. Everything is as it was when
the display was last refreshed. For a forecast of several days or hours use **Weather**.

A small frame leaves out the name of the condition first, then the lowest and highest, then the
icon. The temperature is never cut off, because it could be read as another one. A frame far below
the smallest size stays empty.

The lowest and highest come from the daily forecast of the weather entity. They are left out when
it has none, or none for today: some services start with tomorrow in the evening. An icon and a
name are drawn only for the conditions that Home Assistant knows. **Icon color** is for the weather
icon alone. If it is the same as the background, the icon has the color of the text.

A temperature is written as the entity reports it. On a small frame set **Decimals** to 0, which
makes the number larger.
