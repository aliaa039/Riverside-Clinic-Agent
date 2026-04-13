import { createAPIFileRoute } from '@tanstack/start/api';
import { sendMessageToAI } from '../../lib/ai/agent'; 

export const APIRoute = createAPIFileRoute('/api/chat')({
  POST: async ({ request }) => {
    try {
      // Parse the incoming message and history from the frontend
      const body = await request.json();
      
      // Pass BOTH the new message and the conversation history to the Groq LLM
      const result = await sendMessageToAI(body.message, body.history || []);
      
      // Use the native Web API Response object instead of the imported json
      return Response.json(result);
    } catch (error) {
      console.error("API Route Error:", error);
      return Response.json({ 
        role: 'clinic', 
        content: 'System error. Please try again.', 
        type: 'text' 
      }, { status: 500 });
    }
  },
});