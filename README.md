# wAtlas RP

A browser-based resource pack generator for Bedrock Edition. Draw a shape, give it a name tag and export a .mcpack. This is an early test version. Bedrock rendering, proxy compatibility and other armor stand packs still need testing.

[Open the editor](https://diddi115151.github.io/wAtlas-RP/)

## Editing

Choose Pixel, Pixel Bold or Pixel Mono under Display label. In Highlight, turn off Match outline to choose a second color. Fill and outline opacity work independently. Y is the drawing layer plus the waypoint offset, relative to the stand's feet. The fill begins 1/128 block above Y and the perimeter begins 3/256 block above Y.

Browse 1,708 built-in icons or upload your own image. Draw or edit icon opens a transparent 16, 32 or 64 pixel canvas. Choose Clear for a blank drawing. Use icon puts the artwork into the waypoint. PNG saves it separately. Only selected art is included in the exported pack.

## Start

1. Use the yellow armor stand and its two-block height guide to judge scale. The sample highlights five by four blocks beside the stand.
2. Draw, erase or drag a box. Orbit and pan with the toolbar. Change layer to draw on a different surface. X and Z follow the stand's local axes. Y is measured from its feet.
3. Use the same lowercase tag on several waypoints to place a group on one stand. Use separate tags for independent stands.
4. Save a .watlasrp project to keep an editable copy. Export the .mcpack and activate it in your game or compatible proxy.
5. Place an unequipped armor stand. Apply a name tag bearing the exact configured name. Rotate the stand if necessary. Activate only one generated pack at a time.

## Limitations

The marker is a two-sided sign, fixed relative to the stand. Highlight surfaces are horizontal, with merged fill and perimeter segments. Design for about 64 blocks from the stand. The client may cull it earlier. No live distance counter, scripts or behavior pack. Other packs that change the same entity may conflict. Equipment and vanilla nameplates may still be visible.

Projects are saved in browser storage when available. Image processing and pack generation happen locally. Keep project files private if they contain personal images. The included icon library loads when you first open the picker.

## Credits

Unofficial Minecraft tool, not approved by or associated with Mojang or Microsoft.
The client entity template uses the armor stand definition from Mojang's Bedrock samples v1.26.70.3. © Mojang AB. All rights reserved. [Minecraft EULA](https://www.minecraft.net/en-us/eula).
JSZip 3.10.1 is bundled under the [MIT license](JSZip-LICENSE.txt). Label glyphs are from wAtlas. 
