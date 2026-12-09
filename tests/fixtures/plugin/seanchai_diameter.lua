-- Seanchaí: a stand-in for the Wireshark plugin `seanchai wireshark-plugin` writes, for the tests.
-- seanchai:versions seanchai 0.2.0, corpus 2026.11.12
local EXPLORER = "https://sliva0.github.io/seanchai-explorer/" -- seanchai:explorer

local seanchai = Proto("seanchai", "Seanchaí")
-- The fields and reasons the Wireshark page says the plugin has, in its order.
local REASON_ORDER = { "truncated", "unframed", "deep", "failed", "untyped",
  "unreadable", "codec", "request-unavailable", "request-incomplete",
  "flag-scope" }
local unchecked = ProtoField.uint32("seanchai.unchecked", "Not checked")
local reason = ProtoField.string("seanchai.unchecked.reason", "Reason")
-- explorer links look like EXPLORER .. "#29061-6f0/17.6.2?name=AA-Answer"
return seanchai
