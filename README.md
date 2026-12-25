# natebox

A collection of party games we’re building with friends.

We keep our games in the shared [natebox/](./natebox/) folder. If you’re contributing, you can add your games there too, or create your own folder at the repository root alongside `natebox/`.

For example, a game called *Quick Draw* could go in `natebox/quick-draw/` or `your-name/quick-draw/`.

## Play Texas Hold’em

Use Node.js 22 or newer. From the repository root, run:

```sh
npm ci
npm start
```

1. Open http://localhost:8080 on the shared screen and select **Host on this screen**.
2. Connect 2–16 phones to the same Wi-Fi and scan the QR code. Players can also open the server’s LAN address and enter the four-letter code. The host can join on a phone too.
3. Choose **Play poker**. The shared screen shows the board, pot, stacks and turn. Use your phone to check, call, raise or fold.

Everyone starts with 1,000 play chips. Blinds are 10 and 20. Busted players get a fresh stack on the next deal. Late arrivals join on the next hand. Refresh the same tab to reconnect. An offline player folds after 30 seconds on their turn. No real money.

## Development

Run `npm test` for the poker engine tests. Set `PORT` to change the port or `PUBLIC_URL` to override the QR code origin (for example, on a machine with multiple network adapters).

- `server.js` manages Socket.IO connections, rooms, seat tokens and dispatch. The server sends a separate view to each socket.
- `natebox/poker/index.js` owns shuffling, legal actions, hand scoring and payouts. The game exports `create`, `deal`, `act` and `view`.
- `public/app.js` renders the lobby, shared screen and phone controls. Register new games in the server game map and client renderer map and add a lobby button. Games with continuous movement will need their own input and update loop.

This first version is for trusted groups on a local network. Local HTTP is unencrypted. Rooms are in memory and expire after four hours without activity or on server restart. Use a single process. Before scaling to multiple instances, add shared room storage and event routing.

## Table effects

The shared display animates deals, bets, folds and payouts. At nine players the table switches to a compact grid. Phones signal your turn and show your private cards. Use the sound button on each device to mute effects. Motion follows the device’s reduced-motion preference.

## Hosting from a phone

The first player to join becomes the player host. They can start poker, deal the next hand, return to the lobby and remove offline players between hands. Select **Change host** on the host phone or shared screen to promote another connected player. Host changes leave cards, chip stacks and turn order in place.

The host has 15 seconds to reconnect before the role passes to the earliest connected player. The shared screen keeps its controls and is the only device that can close the room.
