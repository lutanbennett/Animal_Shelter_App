# Add a file moves into the header (#upfab)

The floating button (fixed bottom right, z-40) covered the sticky footer buttons. It is now an icon button beside Assistant in the app header
(label from 1024 px wide). Same card gate (UploadCentre draws nothing without an uploadable type) and same #upbtn behaviour (the sheet's file
input is disabled with its sentence). The sheet is portalled to document.body because the header is a sticky z-30 stacking context.
The account menu may now shrink from sm up: without that the header overflowed 11 px at 768 px.

Rejected: keeping it floating and lifting it over whatever bar is showing; every page would have to report its bar's height.

Cost, not fixed: the header is not sticky below 768 px, so on a phone the button is reached by scrolling to the top, and it is no longer
under the thumb. At 320 px wide the header grows from 119 to 167 px; 360 px and up are unchanged.
