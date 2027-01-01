# Keyboard check

For use before a release or after a change to the page. Open `OpenMetalCalc.html` and use only the keyboard. `npm run test:browser` covers the steps marked with *.

1. Press Tab from the top to the bottom of the page. Every control shows where the focus is, in the order of the page.
2. * The shapes are one stop. The arrow keys, Home and End move between them, and the entered dimensions stay. Enter or Space chooses a shape, which resets its dimensions, and the focus stays on it.
3. * In **Pipe / tube**, enter a wall thickness of 40 mm. The message appears, and a screen reader reads it with each dimension. With 1.5 pieces it reads it with **Pieces** alone, as an invalid entry.
4. Change a dimension with a screen reader on. It reads the new total, not the whole result.
5. * Add three lines to the material list. **Remove** on the second gives the focus to the line that takes its place.
6. * Remove the last line, or press **Clear list**. The focus goes to the heading **Material list**, and the next Tab to **Group by material and shape**.
7. Export the CSV, and open the unit converter with Enter.
