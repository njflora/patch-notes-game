# Patch Notes

A two-player game where the loser gets to change the game.

It starts as two squares shooting at each other. After every match, the loser writes one patch note, such as "getting shot makes you smaller". An AI builds it, everyone checks it on GitHub, and the next match is played with it switched on. It gets strange quickly.

## Play

Open the link your host gave you. There is nothing to install.

- **Play a friend online:** press it, create a room and send your friend the link. They open it and press Join. Up to two people can be in a room.
- **Play the bot:** good for practice and for testing patches.
- **2 players, one keyboard:** for when you are in the same place.

The game needs a computer with a keyboard. Use an up-to-date Chrome, Edge or Firefox.

| | Move | Shoot | Ability |
|---|---|---|---|
| **Blue** | W A S D | F | G |
| **Pink** | Arrow keys | / or Enter | . or right Shift |

Online and against the bot, either set of keys works. First to three rounds wins the match. The ability button does nothing until somebody writes a patch for it.

## How a round works

1. **Play a match.** Voice chat on Discord makes it better.
2. **The loser writes the patch note.** One sentence. Press **Write a patch** in the game.
3. **An AI writes the code.** Press **Copy prompt** and paste it into a new chat in ChatGPT, Claude or Gemini.
4. **The loser tests it.** Paste the code back into the game and press **Test patch**. Then press **Start online match** to try it with the other player before it goes anywhere.
5. **The loser opens a pull request.** Press **Open in GitHub** and follow the steps on screen.
6. **The winner reviews it and merges it.** Wait a minute or two, then both refresh the page. You go back into the same room, with a new version number.

New to GitHub? Start with [GITHUB-GUIDE.md](GITHUB-GUIDE.md). It takes about ten minutes.

## House rules

- The loser starts the next match.
- The patch must affect both players.
- It must still be possible to win.
- The winner can ask for one change before merging. They can't refuse the patch.
- Instead of writing a new patch, the loser can **revert** an old one. That means undoing it.

## For the host

[HOST-SETUP.md](HOST-SETUP.md) covers putting this on GitHub, getting a link everyone can play from, and inviting friends.

## For AI agents

Read [AGENTS.md](AGENTS.md).
