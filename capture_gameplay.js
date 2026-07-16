const puppeteer = require('puppeteer-core');

(async () => {
  console.log("Launching browser instances...");
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page1 = await browser.newPage(); // Hunter
  const page2 = await browser.newPage(); // Chameleon

  // Monitor logs
  page2.on('console', msg => console.log(`[CHAMELEON CONSOLE] ${msg.text()}`));
  page2.on('pageerror', err => console.error(`[CHAMELEON ERROR] ${err.message}`));

  try {
    // 1. Hunter Joins
    console.log("Hunter joining...");
    await page1.goto('http://localhost:8080/', { waitUntil: 'domcontentloaded', timeout: 5000 });
    await page1.waitForSelector('#nickname-input', { timeout: 3000 });
    await page1.focus('#nickname-input');
    await page1.keyboard.down('Control');
    await page1.keyboard.press('KeyA');
    await page1.keyboard.up('Control');
    await page1.keyboard.press('Backspace');
    await page1.type('#nickname-input', 'HunterBot');
    await page1.type('#room-name-input', 'InspectRoom');
    await page1.click('#create-room-btn');

    await page1.waitForFunction(() => {
      const lobby = document.getElementById('lobby-view');
      return lobby && !lobby.classList.contains('hidden');
    }, { timeout: 5000 });

    console.log("Hunter joined lobby. Chameleon joining...");

    // 2. Chameleon Joins
    await page2.goto('http://localhost:8080/', { waitUntil: 'domcontentloaded', timeout: 5000 });
    await page2.waitForSelector('#nickname-input', { timeout: 3000 });
    await page2.focus('#nickname-input');
    await page2.keyboard.down('Control');
    await page2.keyboard.press('KeyA');
    await page2.keyboard.up('Control');
    await page2.keyboard.press('Backspace');
    await page2.type('#nickname-input', 'ChamBot');
    await page2.type('#room-name-input', 'InspectRoom');
    await page2.click('#create-room-btn');

    await page2.waitForFunction(() => {
      const lobby = document.getElementById('lobby-view');
      return lobby && !lobby.classList.contains('hidden');
    }, { timeout: 5000 });

    console.log("Both players in lobby. Starting game...");
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 3. Start Game
    await page1.click('#start-game-btn');

    // Wait for gameplay start
    await page2.waitForFunction(() => {
      const announce = document.getElementById('role-announcement');
      return announce && !announce.classList.contains('hidden');
    }, { timeout: 5000 });

    console.log("Game round started! Waiting for blindfold/spawn delay to settle...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Get Chameleon's spawn position
    const startPos = await page2.evaluate(() => {
      return { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z, myRole: myRole };
    });
    console.log("Chameleon spawn details:", startPos);

    // 4. Force Chameleon position to be near the platform at x: -20, z: 12
    console.log("Teleporting Chameleon close to yellow multi-tier platform at (-20, 12)...");
    await page2.evaluate(() => {
      // Place player standing on the floor right next to the front edge of Tier 1
      physicsPos.set(-20.0, 0.0, 16.5);
    });
    await new Promise(resolve => setTimeout(resolve, 500));

    // Walk forward into the platform to test collision
    console.log("Simulating walking forward into the platform (pressing W for 1 second)...");
    await page2.keyboard.down('KeyW');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await page2.keyboard.up('KeyW');

    // Get current position
    let posAfterWalk = await page2.evaluate(() => {
      return { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z };
    });
    console.log("Position after walking forward:", posAfterWalk);

    // Save screenshot
    await page2.screenshot({ path: 'C:\\Users\\빛쌤\\.gemini\\antigravity\\brain\\a4072af1-57a2-4eec-bc58-356b319dd982\\walk_test.png' });
    console.log("Walk test screenshot saved.");

    // Try lying down (KeyX)
    console.log("Pressing X to lie down...");
    await page2.keyboard.press('KeyX');
    await new Promise(resolve => setTimeout(resolve, 1000));

    let posAfterLie = await page2.evaluate(() => {
      return { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z, isLyingDown: isLyingDown };
    });
    console.log("Position after lying down:", posAfterLie);

    await page2.screenshot({ path: 'C:\\Users\\빛쌤\\.gemini\\antigravity\\brain\\a4072af1-57a2-4eec-bc58-356b319dd982\\lie_test.png' });
    console.log("Lie test screenshot saved.");

  } catch (err) {
    console.error("Test failed:", err.message);
  } finally {
    await browser.close();
    console.log("Browser closed.");
  }
})();
