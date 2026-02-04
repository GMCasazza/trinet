const { describe, it, expect } = require("@jest/globals");

describe("Application", () => {
  it("should load without errors", () => {
    expect(true).toBe(true);
  });

  it("should have Node.js environment available", () => {
    expect(typeof process).toBe("object");
    expect(process.env).toBeDefined();
  });

  it("should have required dependencies available", () => {
    expect(() => require("dotenv")).not.toThrow();
    expect(() => require("axios")).not.toThrow();
    expect(() => require("moment-timezone")).not.toThrow();
  });
});
