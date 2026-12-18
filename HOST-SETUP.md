# Host setup

One person does this once. Everyone else only needs a browser.

## 1. Put the project on GitHub

1. On GitHub, create a new repository called `patch-notes-game`. Make it **Public**, because free accounts need that for step 2. Leave it empty.
2. On the next page, choose **uploading an existing file**.
3. Open the unzipped project folder, select everything inside it and drag it onto the page. Include the `.github` folder.
4. Press **Commit changes**.

Check that the file list shows `index.html` at the top level, not inside another folder.

## 2. Get a link everyone can play from

1. Go to **Settings**, then **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Choose the `main` branch and the `/ (root)` folder, then press **Save**.

After a minute or two, the game is at `https://YOUR-USERNAME.github.io/patch-notes-game/`. It updates itself after every merge. Online play, invite links and the **Open in GitHub** button all work from that address without any setup.

Official guide: [Configuring a publishing source for GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 3. Invite your friends

Go to **Settings**, then **Collaborators**, then **Add people**. You need their GitHub usernames. They must accept the invitation before they can merge.

Collaborators can change the project, and a merged patch runs in everyone's browser. Only invite people you trust.

Official guide: [Inviting collaborators](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository)

## 4. Protect the main copy

This makes pull requests compulsory, so nobody can skip the learning part by accident.

1. Go to **Settings**, then **Rules**, then **Rulesets**, then **New branch ruleset**.
2. Name it `Protect main` and set **Enforcement status** to **Active**.
3. Under **Target branches**, add the default branch.
4. Tick **Require a pull request before merging**. Leave required approvals at 0, or set it to 1 so that the loser can't merge their own patch.
5. Press **Create**.

Official guide: [Creating rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)

## 5. Plan for the first evening

| Time | What happens |
|---|---|
| 10 min | Everyone adds themselves to `PLAYERS.md`, following [GITHUB-GUIDE.md](GITHUB-GUIDE.md) |
| 10 min | Everyone opens the game link and tests connecting. Play the plain game with patch 001 switched off, then with it on |
| 15 min | First round together. Do the whole loop slowly, with everybody watching |
| The rest | Keep going. Each round gets quicker |

Ask people to make their GitHub accounts beforehand. The sign-up and email check can take a while.

## Two ways to use AI

**Friends: copy and paste.** The Copy prompt button gives any AI chat everything it needs in one message. It works with free accounts, and each patch is a single reply.

**Host: an agent.** Open the project in Claude Code, Codex or a similar tool and say:

> Make this patch and open a pull request: "getting shot makes you smaller", by Sam

`AGENTS.md` tells the agent how to name things, how to test the patch and when to stop. `CLAUDE.md` is one line that points Claude to the same file.

## How online play works

The two browsers connect directly to each other. There is no server to run, no port forwarding and no Radmin VPN.

- A free public server, run by the PeerJS project, introduces the two browsers. It is only needed for connecting.
- Whoever presses Start runs the match on their computer, using their patches. The other screen gets the picture and sends back its button presses.
- Because of that, the person who started the match has a small advantage. The further apart you are, the bigger it is. The number beside "Online with" shows the delay. Under 60 ms feels good, and over 150 ms feels slow.
- If the person who started the match switches to another browser tab, the match pauses for both of you. A second screen or a separate window is fine.
- Each room holds two players. Anyone else can watch through a Discord screen share.
- Connecting directly means the two players' computers can see each other's internet address. Play with people you know.

### If two people can't connect

Some home, work and mobile networks block direct connections. Try these in order:

1. Both refresh the page.
2. Swap who creates the room.
3. Turn off any VPN, including Radmin.
4. One person tries a phone hotspot.

If it says it can't reach the connection server, the free server is probably down. Try later, or put the details of a different PeerJS server in `game/settings.js` under `network`.

## Good to know

- The game needs a keyboard, so it doesn't work on phones.
- Switching patches on and off in the side panel changes matches that you start. It doesn't change the game for anyone else.
