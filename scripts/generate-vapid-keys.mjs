#!/usr/bin/env node
/** Prints a fresh VAPID key pair for background reminders (Web Push). Add both to your environment. */
import webpush from "web-push";

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log(`WEB_PUSH_VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`WEB_PUSH_VAPID_PRIVATE_KEY=${privateKey}`);
console.log("WEB_PUSH_CONTACT=mailto:you@example.com");
