<script lang="ts" module>
  /** Own drawings, 42 x 42. `fill` marks solid shapes. */
  const ICONS: Record<string, string> = {
    pen: '<path d="M30 5l7 7-19 19-9 3 3-9z"/><path d="M26 9l7 7"/><path d="M6 38c5-3 8 2 13 0s8-2 12 0" stroke-width="2.500"/>',
    click: '<path class="fill" d="M16 13h10v8H16z"/><path d="M11 21h20v16H11zM21 2v7M10 6l3.500 5M32 6l-3.500 5"/>',
    climb: '<path stroke-width="3" d="M4 8h22M15 8v6"/><path class="fill" d="M6 20c0-4 4-6 9-6h3l9 5v4l-9 5h-4c-5 0-8-3-8-8z"/><path d="M35 9v24M31 14l4-5 4 5M31 28l4 5 4-5"/>',
    tilt: '<g transform="rotate(-14 20 14)"><path stroke-width="3" d="M8 6h24M20 6v6"/><path class="fill" d="M9 19c0-4 4-7 10-7h3l13 5v3l-12 6h-5c-6 0-9-3-9-7z"/></g><path d="M7 35h28M12 30l-5 5 5 5M30 30l5 5-5 5"/>',
    nose: '<path class="fill" d="M21 12c4 0 6 3 6 7s-3 6-4.500 8L22 37h-2l-.500-10C18 25 15 23 15 19s2-7 6-7z"/><path d="M16 38h10"/><path d="M6 22A15.500 15.500 0 0 1 35 14M35 5v9h-9"/>',
    page: '<path d="M10 5h16l7 7v25H10z"/><path d="M26 5v7h7"/><path d="M21 18v11M15.500 23.500h11"/>',
    iris: '<circle cx="21" cy="21" r="16"/><path d="M21 5l7 13M36 16l-15 1.500M35 30L26 17M21 37l-7-13M6 26l15-1.500M7 12l9 13"/>',
    shutter: '<path class="fill" d="M4 13h8l3-5h12l3 5h8v22H4z"/><circle cx="21" cy="23" r="7.500" fill="none" stroke="var(--on)" stroke-width="3"/>',
    focus: '<path d="M4 13V5h8M30 5h8v8M38 29v8h-8M12 37H4v-8"/><circle class="fill" cx="21" cy="21" r="7"/>',
    trolley: '<path d="M3 12h36M9 20l-6-0M33 20h6"/><path class="fill" d="M14 14h14v7H14z"/><path d="M21 21v9M6 17l-3 3 3 3M36 17l3 3-3 3"/><path class="fill" d="M15 30h12v7H15z"/>',
    hook: '<path stroke-width="3" d="M17 4v12c0 3 6 4 6 9a6 6 0 0 1-12 0"/><path d="M33 7v28M28.500 12l4.500-5 4.500 5M28.500 30l4.500 5 4.500-5"/>',
    bricks: '<path class="fill" d="M5 12h14v7H5zM23 12h14v7H23zM5 32h14v6H5zM23 32h14v6H23zM12 22h18v7H12z"/><path d="M21 2v6M18 5h6"/>',
    slew: '<path d="M21 38V14M6 14h30M10 14l11-7 11 7"/><path d="M12 27c-5 1-7 3-7 5 0 3 7 5 16 5s16-2 16-5c0-2-2-4-7-5M33 23l-3.500 4 4.500 3.500"/>',
    shelf: '<path d="M4 20h34M4 37h34"/><path d="M8 20v-8h8v8M22 20a5.5 5.5 0 0 1 11 0M9 37l5-10 5 10M25 37v-7h8v7"/>',
    run: '<circle class="fill" cx="28" cy="9" r="5.5"/><path stroke-width="3.2" d="M25.5 14 18 31"/><path d="M7 36h28M11 36a8 8 0 0 1 16 0"/>',
    follow: '<path class="fill" d="M31 5c4 5.5 6 8.3 6 11a6 6 0 0 1-12 0c0-2.7 2-5.500 6-11z"/><path stroke-width="3" stroke-dasharray=".1 6" d="M24 22c-5 4-13-1-16 5s5 10 11 7 9-3 13 1"/>',
    what: '<path d="M3 13h13l-3 4 4 3-3 5H3M39 13H25l3 4-4 3 3 5h12"/><path class="fill" d="M20.500 28c2.300 3.200 3.500 5 3.500 6.600a3.500 3.500 0 0 1-7 0c0-1.600 1.200-3.400 3.500-6.600z"/>',
    snail: '<path d="M4 33h27c4 0 6-3 6-7v-7M37 19l-3-5M37 19l3-5"/><path d="M31 33a10.500 10.500 0 1 0-20-4c0 4 3 6 6 6"/><path d="M26 27a5 5 0 1 0-8 3"/>',
    home: '<path d="M8 15V8h7M34 15V8h-7M8 27v7h7M34 27v7h-7"/><circle class="fill" cx="21" cy="21" r="4"/>',
    say: '<path class="fill" d="M7 16v10h6.500l8.500 7.500v-25L13.500 16z"/><path d="M28 15a8 8 0 0 1 0 12M32.500 10.500a14 14 0 0 1 0 21"/>',
    mute: '<path class="fill" d="M7 16v10h6.500l8.500 7.500v-25L13.500 16z"/><path d="M29 16l9 10M38 16l-9 10"/>',
    close: '<path d="M11 11l20 20M31 11 11 31"/>',
    play: '<path class="fill" d="M14 9v24l19-12z"/>',
    pause: '<path class="fill" d="M12 9h6v24h-6zM24 9h6v24h-6z"/>',
    info: '<circle cx="21" cy="21" r="15"/><path d="M21 19v10"/><circle class="fill" cx="21" cy="13" r="1.600"/>',
    boom: '<path class="soft" d="M9 37h24M13 33h16v-9H13z"/><path stroke-width="4.500" d="M24 24 13 8"/><path class="soft" d="M13 8 5 14v8"/>',
    arm: '<path class="soft" d="M9 37h24M13 33h16v-9H13zM24 24 15 8"/><path stroke-width="4.500" d="M15 8 6 21"/>',
    bucket: '<path class="soft" d="M20 4 13 15"/><path class="fill" d="M9 16h15c0 11-4 17-13 17-3 0-5-1-7-3z"/><path d="M4 30 1.500 26"/>',
    flush: '<path class="fill" d="M21 4c6 8.500 9.500 13 9.500 18a9.500 9.500 0 0 1-19 0C11.500 17 15 12.500 21 4z"/><path d="M6 37c3-3 6-3 9 0s7 3 10 0 7-3 11 0"/>',
    key: '<circle cx="11" cy="21" r="7"/><path stroke-width="3" d="M18 21h21M31 21v6M37 21v5"/>',
    switch: '<rect x="4" y="13" width="34" height="16" rx="8"/><circle class="fill" cx="29" cy="21" r="5"/><path d="M10 21h8"/>',
    lid: '<path d="M8 15h26v18H8zM14 15v18M21 15v18M28 15v18"/><path d="M12 7c5-3 13-3 18 0M30 2.500V7h-4.500"/>',
    gear: '<circle cx="21" cy="21" r="4"/><circle cx="21" cy="21" r="10.500"/><path stroke-width="4.500" stroke-linecap="butt" d="M21 10.500V5M21 37v-5.500M10.500 21H5M37 21h-5.500M13.600 13.600l-3.900-3.900M32.300 32.300l-3.900-3.900M13.600 28.400l-3.900 3.900M32.300 9.700l-3.900 3.900"/>',
    pedal: '<circle cx="14" cy="27" r="8"/><circle class="fill" cx="14" cy="27" r="2.500"/><path stroke-width="4" d="M14 27 30 13"/><path stroke-width="4.500" d="M23 9.500h14"/>',
    zip: '<path d="M12 4c0 8 6 9 6 16v18M30 4c0 8-6 9-6 16v18"/><path stroke-width="3" d="M18 26h3M21 30h3M18 34h3"/><path class="fill" d="M21 9l5 9h-10z"/>',
    tug: '<path stroke-width="3" d="M15 21H4M9 15l-6 6 6 6M27 21h11M33 15l6 6-6 6"/><path d="M21 8v26" stroke-dasharray="4 4"/>',
    lift: '<path d="M10 5h22v32H10zM21 5v32"/><path class="fill" d="M15.500 14l3 5h-6zM26.500 28l3-5h-6z"/>',
    people: '<circle class="fill" cx="15" cy="11" r="4.500"/><path class="fill" d="M8 35c0-11 2-17 7-17s7 6 7 17z"/><circle cx="29" cy="15" r="3.500"/><path d="M26 35h9c0-9-2-13-6-13-1.500 0-2.700.600-3.600 1.800"/>',
    gas: '<path d="M12 6l14 4-6 26-12-3z"/><path d="M14 13l8 2.300M12.700 19l8 2.300M11.400 25l8 2.300M30 36h6"/>',
    ignition: '<path class="fill" d="M24 4L10 24h9l-3 14 15-21h-9z"/>',
    coin: '<circle cx="21" cy="21" r="14"/><circle cx="21" cy="21" r="8.5"/>',
    smallcoin: '<path d="M7 15a14 14 0 0 0 28 0" stroke-dasharray="3 4"/><circle class="fill" cx="21" cy="21.5" r="7"/>',
    wing: '<circle cx="21" cy="21" r="5"/><path d="M16 21H5M26 21h11" stroke-width="7"/>',
    notefish: '<rect x="4" y="10" width="34" height="22" rx="2"/><path class="fill" d="M12 21c3-5 10-5 13 0l5-4v8l-5-4c-3 5-10 5-13 0z"/>',
    notetree: '<rect x="4" y="10" width="34" height="22" rx="2"/><path class="fill" d="M21 12l6 8h-3l4 5H14l4-5h-3z"/><path d="M21 25v4"/>',
    notestar: '<rect x="4" y="10" width="34" height="22" rx="2"/><path class="fill" d="M21 13l2.400 5 5.500.700-4 3.800 1 5.500-4.900-2.700-4.900 2.700 1-5.500-4-3.800 5.500-.700z"/>',
    warmer: '<path d="M17 24V9a4 4 0 0 1 8 0v15a8 8 0 1 1-8 0z"/><circle class="fill" cx="21" cy="30" r="4"/><path d="M21 27V14"/><path d="M31 10h5M31 16h5M31 22h5"/>',
    window: '<rect x="7" y="6" width="28" height="30" rx="1.5"/><path d="M21 6v30M7 21h28"/>',
    tram: '<path d="M9 15h24v16H9zM9 23h24M21 15l-5-4 5-5M13 6h16"/><circle class="fill" cx="15" cy="34" r="2.500"/><circle class="fill" cx="27" cy="34" r="2.500"/>',
    panto: '<path d="M6 7h30M12 13h18M21 13L10 23l11 11M13 36h16"/>',
    bell: '<path d="M9 30h24c-3-3-4-6-4-11 0-6-3-9-8-9s-8 3-8 9c0 5-1 8-4 11z"/><path d="M21 6v4"/><circle class="fill" cx="21" cy="34" r="2.500"/>',
    jug: '<path d="M8 9h20l-2 5 2 5v15H8V19l2-5z"/><path class="fill" d="M8 23h20v11H8z"/><path d="M28 17h4a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-4"/>',
    thrust: '<path class="fill" d="M22 8h8c4 0 6 6 6 13s-2 13-6 13h-8z"/><path d="M22 8v26M17 13H5M17 21H3M17 29H5"/><circle cx="29" cy="21" r="3.500"/>',
    reverse: '<path class="fill" d="M14 14h14v14H14z"/><path d="M28 14c6 0 9-3 9-9M28 28c6 0 9 3 9 9M32 8l5-4 4 5M32 34l5 4 4-5M10 21H3"/>',
    scoop: '<path class="fill" d="M5 17h22v5a10 10 0 0 1-10 10h-2A10 10 0 0 1 5 22z"/><path stroke-width="3.200" d="M27 19l11-6"/><path d="M9 17c2-6 12-6 14 0M6 37h20"/>',
    snow: '<path d="M21 5v32M7.200 13l27.600 16M34.800 13L7.200 29"/><path d="M16.500 8.500L21 12l4.500-3.500M16.500 33.500L21 30l4.500 3.500M7.500 18.500l5.300-1.900-1-5.500M34.500 23.500l-5.300 1.900 1 5.500M34.500 18.500l-5.300-1.900 1-5.500M7.500 23.500l5.300 1.900-1 5.500"/>',
    lever: '<path d="M14 38V24h12v14M10 38h20"/><path class="fill" d="M14 21c0-4 3-6 6-6l14-9 2 4-11 9c1 1 1 2 1 4z"/><path d="M38 14v14m-3-3l3 3 3-3M35 17l3-3 3 3"/>',
    plate: '<circle cx="21" cy="21" r="15.500"/><circle cx="21" cy="21" r="9"/><circle class="fill" cx="18" cy="19" r="2.800"/><circle class="fill" cx="24.500" cy="23.500" r="2"/><circle class="fill" cx="29" cy="12" r="2.200"/>',
    cam: '<path d="M21 9a14 14 0 1 0 14 14h-5a9 9 0 0 0-9-9z"/><path class="fill" d="M23 5a18 18 0 0 1 16 16h-9a9 9 0 0 0-7-7z"/><circle class="fill" cx="21" cy="23" r="2.800"/>',
    squirt: '<path d="M6 14h17v6H6z"/><path class="fill" d="M8 20h7l-2 14H6z"/><path d="M18 20c0 4-2 6-5 6"/><path d="M27 17h3M27 12l4-2M27 22l4 2M34 17h3M35 9l2-1M35 25l2 1"/>',
    pin: '<circle cx="11" cy="21" r="7"/><path d="M18 21h9" stroke-width="3"/><path d="M31 21h7m-4-4l4 4-4 4"/>',
    knock: '<path class="fill" d="M10 24h22v5H10z"/><path d="M15 29v8h12v-8"/><path d="M21 5v13m-5-5l5 5 5-5"/>',
    soappump: '<path class="fill" d="M15 20h16v14a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z"/><path d="M19 20v-4h8v4M23 16V8M29 8H12v4M10 17v3"/>',
    soaplevel: '<path class="fill" d="M12 25h18v9a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z"/><path d="M12 25V14l4-4V5h10v5l4 4v11"/>',
    petrolgun: '<path class="fill" d="M7 14h18l5 4-3 4H7z"/><path d="M28 21l7 12M11 22v7h11v-7M12 26h8"/>',
    fuel: '<path class="fill" d="M9 24h24v10H9z"/><path d="M9 34V16h15l3-7h6v25z"/>',
    handpump: '<path class="fill" d="M17 16h8v18h-8z"/><path d="M12 6h18M21 6v10M11 36h20M25 31h8"/>',
    flattyre: '<path d="M9 34a14 14 0 1 1 24 0z"/><circle class="fill" cx="21" cy="24" r="5"/><path d="M6 37h30"/>',
    railbus: '<path class="fill" d="M8 11h26a3 3 0 0 1 3 3v14H5V14a3 3 0 0 1 3-3z"/><circle cx="13" cy="30" r="3.5"/><circle cx="29" cy="30" r="3.5"/><path d="M3 35h36"/>',
    plugout: '<path class="fill" d="M14 5h14v8l-4 5h-6l-4-5z"/><path d="M21 18v4M10 37v-7h22v7M17 30v-4M25 30v-4"/>',
    smokepan: '<path class="fill" d="M12 28h20l-3 6H15z"/><path d="M12 29H4M16 24c-3-4 3-6 0-11M22 24c-3-4 3-6 0-14M28 24c-3-4 3-6 0-11"/>',
    handfan: '<path class="fill" d="M21 27c-8-1-12-6-11-12S16 6 21 6s10 3 11 9-3 11-11 12z"/><path d="M21 27v10M5 22l-2 5M37 22l2 5"/>',
    stripes: '<path d="M7 10v22M12 10v22M16 10v22M23 10v22M27 10v22M35 10v22"/><path d="M20 10v22M31 10v22" stroke-width="4"/>',
    mirrors: '<path class="fill" d="M16 10h10l7 7v10l-7 7H16l-7-7V17z"/><path d="M21 4a18 18 0 0 1 14 7m0-5v5h-5"/>',
    packet: '<path class="fill" d="M12 10h18v24H12z"/><path d="M12 10l4-5h18l-4 5M34 5v23l-4 6"/>',
    bikebell: '<path class="fill" d="M8 27a13 12 0 0 1 26 0z"/><path d="M21 15v-3M6 31h30M4 13c1-3 3-6 6-8m28 8c-1-3-3-6-6-8"/>',
    thumb: '<path class="fill" d="M22 6c3 0 5 2 5 5v9h4c3 0 5 2 5 5v11H20L10 25c-2-2 1-5 3-3l4 3V11c0-3 2-5 5-5z"/><path d="M12 14l-6-6m0 5V8h5"/>',
    coaster: '<path d="M3 38c9 0 9-17 17-17s9 17 19 17"/><path class="fill" d="M9 6h4l1 5h9l4-3v8H9z"/><circle cx="13" cy="17.500" r="2.500"/><circle cx="23" cy="17.500" r="2.500"/><path d="M31 11h8m-3.500-4l4 4-4 4"/>',
    peak: '<path class="fill" d="M4 36L16 13l5 9 3-5 10 19z"/><path d="M36 6v20m-4-16l4-4 4 4m-8 12l4 4 4-4"/>',
    mower: '<path class="fill" d="M22 22h14l2 8H20z"/><path d="M22 24L6 8"/><path d="M4 10l5-5"/><circle cx="24" cy="33" r="3.500"/><circle cx="35" cy="33" r="3.500"/>',
    grass: '<path d="M6 36h30"/><path d="M13 36C13 26 11 20 7 16M21 36V8M29 36c0-10 2-16 6-20"/><path d="M17 12l4-5 4 5"/>',
    height: '<path d="M6 36h30"/><path class="fill" d="M8 20h18v5H8z"/><path d="M33 9v22m-4-18l4-4 4 4m-8 14l4 4 4-4"/>',
    umbrella: '<path class="fill" d="M5 21a16 14 0 0 1 32 0c-3-3-6-3-8 0-3-3-13-3-16 0-2-3-5-3-8 0z"/><path d="M21 4v30a4 4 0 0 1-8 0"/>',
    crank: '<circle class="fill" cx="10" cy="30" r="5"/><path d="M10 30L26 12h10"/><path d="M28 12h8" stroke-width="6"/>',
    spin: '<circle cx="21" cy="21" r="15"/><path d="M21 12a9 9 0 1 1-8.500 6"/><path class="fill" d="M9 20l3-6 5 4.500z"/>',
    tap: '<path d="M6 14h18a7 7 0 0 1 7 7v2"/><path d="M15 14V7M9 7h12"/><path class="fill" d="M31 27c3 4 4 5.500 4 7.500a4 4 0 0 1-8 0c0-2 1-3.500 4-7.500z"/>',
    flame: '<path d="M21 5c2 7 10 10.500 10 20a10 10 0 0 1-20 0c0-4 2-6.500 4-9 1 2.500 2 3.500 3.500 4C18 15 18.500 9.500 21 5z"/><path class="fill" d="M21 23c1 3 4 4 4 7.500a4 4 0 0 1-8 0c0-3.500 3-4.500 4-7.500z"/>',
    hornlong: '<path d="M5 17v10M5 22h16c8 0 13-3 18-8v16c-5-5-10-8-18-8"/>',
    hornshort: '<path d="M14 17v10M14 22h5c7 0 11-3 15-8v16c-4-5-8-8-15-8"/>',
    signal: '<path d="M4 15v8M4 19h9c5 0 8-2 11-6v12c-3-4-6-6-11-6M4 32h7c4 0 7-2 9-5v10c-2-3-5-5-9-5"/><path d="M30 14c2 3 2 7 0 10M36 10c4 6 4 13 0 19"/>',
    wind: '<path d="M4 14h20c5 0 6-7 1-7-2 0-4 1-4 3M4 21h30c5 0 6-8 0-8-2 0-4 1-4 3M4 28h18c5 0 5 7 0 7-2 0-3-1-3-3"/>',
    nozzle: '<path d="M22 24L32 5"/><path class="fill" d="M12 29l3-5h14l3 5z"/><path d="M10 35H3l3-3M3 35l3 3M34 35h7l-3-3M41 35l-3 3"/>',
    tipout: '<path d="M12 6l20 6-4 14-20-6z"/><path class="fill" d="M8 27h3v3H8zM15 31h3v3h-3zM7 35h3v3H7zM22 34h3v3h-3zM30 32h3v3h-3zM14 38h3v3h-3z"/>',
    door: '<path d="M22 6h14v31H22zM22 18h14"/><path class="fill" d="M22 6L7 10v31l15-4z"/><path stroke="var(--on-dark, #fff)" d="M11 20v7"/>',
    pot: '<path class="fill" d="M9 21h24v12a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z"/><path d="M5 24h4M33 24h4M15 16c-3-3 2-5 0-9M21 16c-3-3 2-5 0-9M27 16c-3-3 2-5 0-9"/>',
    pendulum: '<path d="M12 5h18M21 5l8 24"/><circle class="fill" cx="30" cy="32" r="6"/><path d="M21 5l-8 24" stroke-dasharray="3 4"/><path d="M8 33l-3 3M8 39l-3-3"/>',
    bob: '<path d="M21 4v34"/><circle class="fill" cx="21" cy="21" r="6.500"/><path d="M33 14V6l-3.500 3.500M33 6l3.500 3.500M33 28v8l-3.500-3.500M33 36l3.500-3.500"/>',
    chain: '<rect x="14" y="3" width="8" height="13" rx="4"/><rect x="14" y="13" width="8" height="13" rx="4"/><circle cx="18" cy="31" r="5.500"/><path stroke-width="3" d="M32 12v18M26.500 25l5.500 6 5.500-6"/>',
    keys: '<path d="M4 8h34v26H4zM12.500 22v12M21 22v12M29.500 22v12"/><path class="fill" d="M9.500 8h6v14h-6zM18 8h6v14h-6zM26.500 8h6v14h-6z"/>',
    foot: '<path d="M6 12h12v8H6z"/><path class="fill" d="M18 14l17 7c3 1.500 2 7-2 6l-15-7z"/><path d="M6 36h30M27 6v7M23.500 10l3.500 3.500 3.500-3.500"/>',
    finger: '<path d="M16 22V8a3.500 3.500 0 0 1 7 0v10l7 2c2.500.700 4 2.500 4 5v4c0 5-3 9-9 9s-8-3-10-7l-4-7c-1.500-3 2-5 4-3z"/>',
    steam: '<path d="M8 34h26M12 34V22h18v12"/><path d="M15 16c-3-3 3-5 0-9M21 16c-3-3 3-5 0-9M27 16c-3-3 3-5 0-9"/>',
    turnback: '<path d="M6 14h26M25 7l7 7-7 7"/><path d="M36 28H10M17 21l-7 7 7 7"/>',
    spiral: '<path d="M5 13h32M5 29h32"/><path d="M9 29l7-16M18 29l7-16M27 29l7-16"/><path d="M12 6H5m3-3L5 6l3 3M30 36h7m-3-3l3 3-3 3"/>',
    silo: '<path d="M12 4h18v9l-6 7h-6l-6-7z"/><path class="fill" d="M18 24h6v4h-6zM15 31h12v3H15zM11 37h20v3H11z"/>',
    bin: '<path class="fill" d="M10 14h20l-2 22H12z"/><path d="M8 9l24-3"/><path d="M16 5l6-1"/><path d="M35 14c3 5 3 11 0 16m-3-3l3 3 3-3"/>',
    press: '<path class="fill" d="M9 6h7v30H9z"/><path d="M20 21h12m-5-5l5 5-5 5"/><path d="M36 8v26"/>',
    dump: '<path class="fill" d="M5 20h17v12H5z"/><path d="M22 18L34 7M26 26h12m-4-4l4 4-4 4"/>',
    gust: '<path d="M5 17h20a5 5 0 1 0-5-5M5 25h12"/><path d="M37 21a12 12 0 0 1-16 11"/><path d="M26 27l-6 5 6 5"/>',
    bread: '<path class="fill" d="M9 24v-9c-3-1-4-8 2-9h14c6 1 5 8 2 9v9z"/><path d="M4 30h30" stroke-width="3"/><path d="M38 12v18M34.500 26.500L38 30l3-3.500"/><path class="soft" d="M4 38h30"/>',
    slice: '<path class="fill" d="M10 36V19c-5-2-5-12 3-13h16c8 1 8 11 3 13v17z"/><path d="M21 14v13M14.500 20.500h13"/>',
    toasted: '<path d="M10 36V19c-5-2-5-12 3-13h16c8 1 8 11 3 13v17z"/><path class="fill" d="M21 6h8c8 1 8 11 3 13v17H21z"/>',
    yaw: '<path d="M21 4v34" stroke-width="3"/><path class="fill" d="M15 15h12v13a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z"/><path d="M7 10h28" stroke-width="3"/>',
    sluice: '<path d="M21 4v14M13 11l8-7 8 7"/><path class="fill" d="M12 18h18v8H12z"/><path d="M4 33c4-4 7-4 11 0s7 4 11 0 7-4 12 0"/>',
    gate: '<path d="M5 6v30M37 6v30" stroke-width="3"/><path class="fill" d="M8 10l11 4v20L8 30zM34 10l-11 4v20l11-4z"/>',
    boat: '<path class="fill" d="M4 22h34l-5 10H9z"/><path d="M11 22v-9h12v9M23 17h7v5"/><path d="M4 37c4-3 7-3 11 0s7 3 11 0 7-3 12 0"/>',
    windup: '<path d="M21 19v18" stroke-width="4"/><path d="M21 19c-3-11-15-11-15-3s12 9 15 3c3-11 15-11 15-3s-12 9-15 3z"/>',
    note: '<path d="M15 32V9l18-4v22"/><ellipse class="fill" cx="10.500" cy="32" rx="5" ry="4"/><ellipse class="fill" cx="28.500" cy="27" rx="5" ry="4"/><path d="M15 14l18-4"/>',
    stairs: '<path d="M5 34h7v-6h7v-6h7v-6h7v-6h5"/><path class="soft" d="M5 22L25 5"/>',
    suitcase: '<rect class="fill" x="8" y="14" width="26" height="22" rx="3"/><path d="M16 14V7h10v7"/><path d="M8 21h26M8 29h26" stroke="none"/>',
    dive: '<path class="fill" d="M7 22c0-4 5-6 13-6s15 2 15 6-7 6-15 6S7 26 7 22z"/><path d="M18 16v-5h6v5M4 18v8"/><path d="M21 8V3M18.500 5.500L21 3l2.500 2.500M21 32v6M18.500 35.500L21 38l2.500-2.500"/>',
    screw: '<circle class="fill" cx="21" cy="21" r="3.500"/><path d="M21 17.500c-5-3-5-11 0-13 5 2 5 10 0 13zM24 22.800c5-2.800 12 1 11.300 6.300-4.300 3.200-11.300-1-11.300-6.300zM18 22.800c0 5.300-7 9.500-11.300 6.300C6 23.800 13 20 18 22.800z"/>',
    impeller: '<circle cx="21" cy="21" r="15.500"/><circle class="fill" cx="21" cy="21" r="3.500"/><path d="M21 17c-1-4 2-8 6-8M24.500 21c4-1 8 2 8 6M21 25c1 4-2 8-6 8M17.500 21c-4 1-8-2-8-6"/>',
    aim: '<path stroke-width="3" d="M5 34L17 24"/><path d="M20 21C26 14 33 14 37 24"/><path d="M34 21l3 4 3-4"/><path class="soft" d="M3 38h14"/>',
    hydrant: '<path class="fill" d="M14 15a7 7 0 0 1 14 0v21H14z"/><path d="M10 37h22M9 20v7M33 20v7M9 23.500h24M21 4v4"/>',
    whistle: '<path class="fill" d="M16 14h10v22H16zM14 38h14v3H14z"/><path d="M18 9h6M30 16l6-4M30 21h7M12 16l-6-4M12 21H5"/>',
    stage: '<path d="M16 18v-6c0-4 2.500-7 5-9 2.500 2 5 5 5 9v6z"/><path class="fill" d="M16 25h10v9l2.500 4h-15l2.500-4z"/><path d="M33 23v10M30 30l3 3.500 3-3.500"/>',
    handwheel: '<circle cx="21" cy="21" r="14" stroke-width="3.4"/><circle class="fill" cx="21" cy="21" r="3.4"/><path d="M21 17.6V7M24 23l9 5.4M18 23l-9 5.4"/>',
    needle: '<path stroke-width="3" d="M27 5v27l-1.5 5-1.5-5V5z"/><path d="M25.500 29.500c-5 0-6 5-11 3.500S9 25 15 21s4-9-3-12"/>',
    stitches: '<path d="M5 14h32M5 28h32" class="soft"/><path stroke-width="3.600" d="M6 21h6M18 21h6M30 21h6"/>',
    turn: '<path stroke-width="3" d="M34 14a15 15 0 1 0 2 9"/><path stroke-width="3" d="M36 6v9h-9"/>',
  };
  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let { name, size = 42 }: { name: string; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 42 42" aria-hidden="true">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- own constant strings -->
  {@html ICONS[name] ?? ''}
</svg>

<style>
  svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  svg :global(.fill) {
    fill: currentColor;
  }
  svg :global(.soft) {
    opacity: 0.45;
  }
</style>
