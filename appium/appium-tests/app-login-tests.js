/**
 * GovAssist AI Mobile Frontend - Appium / WebdriverIO Page Object Model
 * File: appium/appium-tests/app-login-tests.js
 */

export const androidCapabilities = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:deviceName': 'Android Emulator',
  'appium:appPackage': 'com.govassist.govassist_ai_mobile',
  'appium:appActivity': '.MainActivity',
  'appium:newCommandTimeout': 240,
  'appium:autoGrantPermissions': true,
};

export const mobileWebCapabilities = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:deviceName': 'Android Emulator',
  browserName: 'Chrome',
  'appium:chromeOptions': {
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=390,844'],
  },
};

export class MobileAuthPage {
  constructor(client) {
    this.client = client;
  }

  selectors = {
    root: '#root',
    emailInput: 'input[type="email"]',
    passwordInput: 'input[type="password"]',
    submitBtn: 'form button[type="submit"]',
    menuBtn: 'button[aria-label="menu"]',
    languageSelector: '[aria-label="Language Selector"]',
  };

  async open(targetUrl = process.env.TEST_BASE_URL || 'http://10.0.2.2:5173') {
    await this.client.url(`${targetUrl}/login`);
    const emailEl = await this.client.$(this.selectors.emailInput);
    await emailEl.waitForDisplayed({ timeout: 10000 });
  }
}
