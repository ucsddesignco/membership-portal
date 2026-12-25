# Add a server backend
Status: proposed
Context: The app talks to Supabase directly. The team plans to add a server.
Decision: Move sensitive reads and writes behind server code. The design is still to be agreed.
Consequences: Once accepted, new sensitive operations go through the server, and secret keys stay server-side.
