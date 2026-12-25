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

### Arcade Poker

On the shared screen or host phone, select **Arcade** before starting. Classic is the default. Return to the lobby between hands to change modes and reset stacks.

**Tournament** starts with exactly three players and 1,000 chips each. Blinds start at 10/20 and double every five hands up to 2,560/5,120. Players with no chips are eliminated. Late arrivals spectate. The last player with chips wins. **Party game** keeps the 2–16 player format with fixed blinds and automatic rebuys.

You start with three random powers and 10 energy. Play as many powers as your energy allows on your turn before betting. Each new hand refills used slots and restores two energy up to 15. Open **Power guide** on your phone for details.

| Energy | Powers |
| --- | --- |
| 2 | Clone, X-Ray |
| 3 | Intel, EMP |
| 4 | Disintegrate, Scanner |
| 5 | Engineer, Reload, Upgrade |

Clone copies the most recent non-Clone power this hand, including your own, into its slot. Using that copy costs the usual energy. EMP prevents further powers through the current betting round. X-Ray reveals one random hidden card from each opponent still in the hand. Everyone sees these cards until replaced. Engineer publicly selects the top card from three candidates and discards the other two. Reload or Upgrade can draw it, Scanner can discard it, and another Engineer can change it. Scanner privately shows two cards and publicly reports whether one was discarded. Intel continues through EMP. Deck powers remain available on the river when the deck allows.

Disintegrate can only remove a card dealt this betting round. Going all-in protects every card already on the board. Later streets are still eligible. Our provisional house rule removes cards without replacement and leaves at least three shared cards by showdown. The server reserves enough cards to finish the hand, so some draws may become unavailable at large tables.

## Play Mind Meld

Host a room on a shared screen and join from 3–16 phones. Select **Mind Meld** in the lobby. The spotlight player privately taps their favorite answer while everyone else guesses what they chose. Picks lock on tap. Once everyone answers, compare guesses and ask the spotlight player to explain their pick.

Each match earns the guesser one point, doubled on the second lap. Everyone gets two turns in the spotlight. Five players play ten different questions. Highest score wins and ties share the win. The host advances rounds and can skip missing players. Return to the lobby for a new roster or rematch.
