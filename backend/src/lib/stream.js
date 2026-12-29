import { StreamChat } from "stream-chat";
import "dotenv/config";

const apiKey = (process.env.STREAM_API_KEY || process.env.STEAM_API_KEY || "").trim();
const apiSecret = (process.env.STREAM_API_SECRET || process.env.STEAM_API_SECRET || "").trim();

export function isStreamConfigured() {
  return Boolean(apiKey && apiSecret);
}

const streamClient = isStreamConfigured() ? StreamChat.getInstance(apiKey, apiSecret) : null;

if (!streamClient) {
  console.warn("Stream API credentials missing (STREAM_API_KEY / STREAM_API_SECRET).");
}

export const upsertStramUser = async function (userData) {
  if (!streamClient) return userData;
  try {
    await streamClient.upsertUsers([userData]);
    return userData;
  } catch (error) {
    console.log(`Error upserting stream user: ${error}`);
  }
};

export const generatestreamToken = async function (userId) {
  if (!streamClient) {
    throw new Error("GetStream credentials (STREAM_API_KEY / STREAM_API_SECRET) are not configured on the server.");
  }
  const userIdStr = userId.toString();
  return streamClient.createToken(userIdStr);
};
