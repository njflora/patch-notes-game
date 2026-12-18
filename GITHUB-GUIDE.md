# GitHub in ten minutes

You already know how to download something from GitHub. This is the other half: how to change something.

## The idea

GitHub keeps one main copy of a project, called `main`. Nobody changes it directly. You make your change on a separate copy, then ask for it to be added. Every change is recorded, so anything can be undone.

## The words

| Word | What it means | In this game |
|---|---|---|
| **Repository** (repo) | The project folder, with its full history | Patch Notes |
| **Branch** | A separate copy where you can make changes safely | Where your patch lives before it is accepted |
| **Commit** | A save, with a short message saying what you did | "Patch 004: Landmines" |
| **Push** | Sending commits from your computer up to GitHub | Not needed here, because you work on the website |
| **Pull request** (PR) | Asking for your branch to be added to `main` | "Please accept my patch" |
| **Review** | Someone else looking at your pull request | The winner's job |
| **Merge** | Accepting it, so your change becomes part of `main` | Your patch is in the game |
| **Revert** | Undoing a merge | Removing a patch everyone regrets |

There is no such thing as a "push request". You **push** your own work up to GitHub, then you open a **pull request** to ask for it to be merged. "PR" always means pull request.

## Your first pull request

Do this once, before your first match. If there are several of you, go one at a time.

1. Make a free account at [github.com](https://github.com), and send your username to the host.
2. Accept the invitation. It arrives by email, and also appears in your GitHub notifications.
3. Open `PLAYERS.md` in the project and press the **pencil** icon.
4. Copy the last row, paste it underneath, and change it to be about you.
5. Press **Commit changes**. Write a short message, such as "Add Sam to players".
6. Choose **Create a new branch for this commit and start a pull request**, then press **Propose changes**.
7. Press **Create pull request**.
8. Send the link to a friend. They press the **Files changed** tab. Green lines were added and red lines were removed.
9. Your friend presses **Merge pull request**, then **Confirm merge**.

That is the whole process. Professional developers do the same thing every day.

## Sending a patch

The game does most of this for you. Press **Write a patch** and follow the four steps. The last one opens GitHub with your file already filled in, and then it is steps 5 to 7 above.

If GitHub only offers to commit straight to `main`, stop and ask the host.

## Reviewing a patch

This is the winner's job.

1. Open the **Pull requests** tab and choose the patch.
2. Look for the **green tick**. Two bots have already played the game with this patch. A red cross means something broke, so press **Details** to see what.
3. Press **Files changed**. You don't need to understand the code. Check three things:
   - Only one file was added, and it is in the `patches` folder.
   - The `title` and `note` match what the loser asked for.
   - The change affects both players.

   To try it before merging, ask the loser to press **Start online match**. Their match uses their new patch, even before it is merged.
4. If you want your one change, leave a comment saying what it is.
5. Otherwise, press **Merge pull request**, then **Confirm merge**.
6. Wait a minute or two, then refresh the game. The version number goes up.

## Undoing a patch

Open the merged pull request and press **Revert**. GitHub makes a new pull request that takes the patch out. Merge that one as well.

## When something goes wrong

**"This branch has conflicts."** Two people changed the same thing at once, and GitHub wants a person to choose.

- In `PLAYERS.md`, press **Resolve conflicts**. Delete the lines that start with `<<<<<<<`, `=======` and `>>>>>>>`, keep both names, then press **Mark as resolved** and **Commit merge**.
- For a patch, two people picked the same number. Close the second pull request without merging, refresh the game, and send that patch again. It gets the next number.

**The red cross.** Copy the line that starts with PROBLEM into your AI chat and ask for a fix. Then open your patch file on your branch, press the pencil icon, paste in the new code and commit to the same branch. The pull request updates itself.

**The new patch isn't in the game.** Wait two minutes, then refresh again.
