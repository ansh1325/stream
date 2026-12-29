import React, { useEffect, useState } from "react";
import { useParams } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { useQuery } from "@tanstack/react-query";
import { getStreamToken } from "../lib/api";
import { Channel, ChannelHeader, Chat, MessageComposer, MessageList, Window } from "stream-chat-react";
import { StreamChat } from "stream-chat";
import toast from "react-hot-toast";
import ChatLoader from "../components/ChatLoader";
import CallButton from "../components/CallButton";

const StreamApiKey = import.meta.env.VITE_STREAM_API_KEY || import.meta.env.VITE_STEAM_API_KEY;

const ChatPage = () => {
  const { id: targetUserId } = useParams();

  const [chatClient, setChatClient] = useState(null);
  const [channel, setChannel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chatError, setChatError] = useState("");

  const { authUser } = useAuthUser();
  const { data: tokenData, error: tokenError } = useQuery({
    queryKey: ["streamToken"],
    queryFn: getStreamToken,
    enabled: !!authUser,
  });

  useEffect(() => {
    let active = true;
    let connectedClient = null;

    const initChat = async () => {
      if (!authUser) return;
      if (!StreamApiKey) {
        setChatError("Chat API key is not configured in frontend build.");
        setLoading(false);
        return;
      }
      if (tokenError) {
        setChatError(tokenError?.response?.data?.message || "Failed to fetch Stream chat token.");
        setLoading(false);
        return;
      }
      if (!tokenData?.token) return;

      try {
        setChatError("");
        const client = StreamChat.getInstance(StreamApiKey);
        if (client.userID && client.userID !== authUser._id) {
          await client.disconnectUser();
        }
        if (!client.userID) {
          await client.connectUser(
            {
              id: authUser._id,
              name: authUser.fullName,
              image: authUser.profilePic,
            },
            tokenData.token
          );
        }

        const channelId = [authUser._id, targetUserId].sort().join("_");
        const currChannel = client.channel("messaging", channelId, {
          members: [authUser._id, targetUserId],
        });

        await currChannel.watch();
        if (!active) {
          await client.disconnectUser();
          return;
        }
        connectedClient = client;
        setChatClient(client);
        setChannel(currChannel);
      } catch (error) {
        console.log(`Error initializing chat: ${error}`);
        if (active) {
          setChatError("Could not connect to real-time chat channel. Please try refreshing.");
          toast.error("Could not connect to chat");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    initChat();

    return () => {
      active = false;
      if (connectedClient) {
        connectedClient.disconnectUser().catch(() => {});
      }
    };
  }, [tokenData, tokenError, authUser, targetUserId]);

  const handleVideoCall = async () => {
    if (channel) {
      const callUrl = `${window.location.origin}/call/${channel.id}`;
      await channel.sendMessage({
        text: `I've started a video call. Join me here: ${callUrl}`,
      });
      toast.success("Video call link sent! Opening call room...");
      window.open(callUrl, "_blank");
    }
  };

  if (loading) return <ChatLoader />;

  if (chatError || !chatClient || !channel) {
    return (
      <div className="h-[80vh] flex items-center justify-center p-6">
        <div className="card bg-base-200 max-w-md w-full p-6 text-center space-y-3">
          <h3 className="font-bold text-lg text-error">Chat Unavailable</h3>
          <p className="text-sm opacity-80">{chatError || "Unable to open conversation channel."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[93vh]">
      <Chat client={chatClient}>
        <Channel channel={channel}>
          <div className="w-full h-full relative">
            <Window>
              <div className="relative w-full">
                <ChannelHeader />
                <CallButton handleVideoCall={handleVideoCall} />
              </div>
              <MessageList />
              <MessageComposer />
            </Window>
          </div>
        </Channel>
      </Chat>
    </div>
  );
};

export default ChatPage;
