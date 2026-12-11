/**
 * Development only. Wallet extensions run their own scripts in the page, and when one fails on its own (MetaMask's
 * "Failed to connect to MetaMask" at page load) the Next.js error screen covers the app as if the app had crashed.
 * This keeps such errors off that screen; they still appear in the browser console. Anything with a frame from this
 * site is left alone.
 */
export const IGNORE_EXTENSION_ERRORS = `(function(){function foreign(s){return typeof s==="string"&&s.indexOf("-extension://")>-1&&s.indexOf(location.origin)<0}addEventListener("unhandledrejection",function(e){if(foreign(e.reason&&e.reason.stack))e.stopImmediatePropagation()},true);addEventListener("error",function(e){if(foreign((e.error&&e.error.stack)||e.filename))e.stopImmediatePropagation()},true)})()`;
