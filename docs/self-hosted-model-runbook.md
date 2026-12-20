# Running the assistant's model on your own computer

For Lutan. Plain steps, in order. Nothing here costs money, and nothing you type
leaves your own machine. **Do not start until you have time for a big download
(several gigabytes).**

The model runs on hardware you own. Renting a cloud computer and using Claude's service are ruled out.

**SUPERSEDED 2026-12-20 for the interim: a hosted open model is now allowed, in one form only.** Lutan, 2026-12-20: *"Yes go with the cloudflare solution as an interim"*, because a machine of our own is not affordable now. The assistant may use Cloudflare's free Workers AI (`@cf/zai-org/glm-4.7-flash`) until there is a machine. **It moves back to a machine of our own by changing settings only** (the Ollama lines in `.env.example`), and the hosted choice is dropped when the machine is bought, or if the account ever has to go on a paid Workers plan (a call beyond the free day is then charged, which is the one thing it must never be). What is sent, the key, and the limits: `docs/decisions/2026-12-20-assistant-on-cloudflare.md`.

## What you are setting up

A small program called **Ollama** that runs an AI model on a computer. The shelter
app asks it questions through your own network. If it is switched off or
unreachable, **the assistant still works the old way** (the keyword reader). The
model only adds understanding on top.

## Step 1. Install Ollama (the laptop)

**On Windows:**

1. Go to **ollama.com/download** and download the Windows installer.
2. Run it and click through. It starts itself in the background.
3. Open **PowerShell** and type:

```powershell
ollama --version
```

You should see a version number. If you see "not recognised", close PowerShell,
open a new one and try again.

**On a Mac:**

1. Go to **ollama.com/download**, choose **macOS**, and download the file
   (`Ollama.dmg`). Open it and drag **Ollama** into **Applications**.
2. Open **Ollama** from Applications. A small llama appears in the bar at the top
   of the screen. That means it is running.
3. Open **Terminal** (press Command and Space, type Terminal, press Enter) and type
   the same command as above, `ollama --version`. Every `ollama` command in this
   runbook is typed the same way on a Mac, in Terminal instead of PowerShell.

## Step 2. Download a model

Models are chosen from the replay's numbers, not here. Try them **in this order**,
one at a time (each is a separate download; none is declared the winner):

| Order | Name to type | Download | Why it is on the list |
|---|---|---|---|
| 1 | `qwen3:8b` | about 5 GB | Built for calling tools, small enough for 16 GB of memory. |
| 2 | `llama3.1:8b` | about 5 GB | Widely used, well known for calling tools. |
| 3 | `mistral-nemo` | about 7 GB | A bigger 12B model with tool calling. A squeeze on this laptop. |

Sizes are approximate and the Ollama website is the authority. To download the first:

```powershell
ollama pull qwen3:8b
```

You should see a progress bar that ends with `success`.

### Models that can read a picture

The table above only reads text. Three of the four jobs this machine is for
start from a **photograph**: a bill, a lab report, a picture of a resident. Those
need a model that can look at an image. Try these **in this order**, one at a time,
the same way (none is declared the winner; the replay decides). Sizes are what the
Ollama website listed on 2026-12-10, and **nothing here has been run yet**: this
table is research, not a measurement.

| Order | Name to type | Download | What it is good for, and what it costs |
|---|---|---|---|
| V1 | `qwen3-vl:8b` | about 6 GB | The newest of the list. Its page says it reads text in 32 languages and copes with long documents. Needs a recent Ollama (0.12.7 or newer), so update Ollama first. **Run: 6 of 6 lab reports and 6 of 7 receipt dates right, no panel error; weak on supplier names and long invoice numbers; about 4 to 5 minutes a page on CPU.** |
| V2 | `qwen2.5vl:7b` | about 6 GB | Its page names invoices, forms and tables as what it is built for. Older than V1 but a safe second opinion. Needs Ollama 0.7.0 or newer. **Run: lab numbers and dates all right, but listed a panel the report lacks on 3 of 6; best of the two on suppliers and invoices; about 4 minutes a page on CPU.** |
| V3 | `gemma3:12b` | about 8 GB | Google's model, said to know over 140 languages. A different family, so it may fail in different places. A tighter fit on 16 GB of memory. |
| V4 | `minicpm-v:8b` | about 5.5 GB | Its page calls its text reading strong. Older, and Thai is not on its list. A cheap extra check. |
| small | `qwen3-vl:4b` | about 3.3 GB | Try this on the laptop only to see whether the idea works at all. Expect it to be less careful. |

Not on the list on purpose: `llama3.2-vision:11b` (about 8 GB). Its own page says
**English is the only language it supports with pictures**, and the shelter's bills
are Thai.

**Which one for which job** (a starting guess from the descriptions, to be settled
by the replay, not by this page):

- **Reading a Thai bill or receipt:** V1 first, V2 second. These are built to read
  printed text and tables. **None of the pages names Thai for pictures**, so Thai
  reading is the thing most in need of a real test.
- **Reading a lab report (columns of numbers and units):** V2 first, then V1. Tables
  and forms are what V2's page describes.
- **Judging whether two photographs show the same animal:** V3 first, V1 second. This
  is looking, not reading. The text readers may be weaker at it. It is the job we
  know least about.
- **Small notes with no picture:** the text models in the first table are enough.

**Still unknown, and only a run can tell us:** how fast each is on the machine, how
many of the Thai bills each reads right, and how much memory each really needs. The
measurements are items 3, 4 and 5 under `#z04wr`, to be done when the computer is not
busy building the app.

Pull a picture model exactly like the others, for example
`ollama pull qwen3-vl:8b`. To try one on a photograph on a Mac or in PowerShell, put
the picture's path after your question: `ollama run qwen3-vl:8b "Read this bill: the full path of the picture"`.

## Step 3. Check it answers

```powershell
ollama run qwen3:8b "Say hello in five words"
```

A short sentence comes back. **On this laptop the first answer can take half a
minute or more. That is normal.** Type `/bye` to leave.

Then check the address the app will use, which is the same server:

```powershell
curl.exe http://localhost:11434/v1/models
```

You should see text containing `qwen3:8b`.

## Step 4. Tell the app to use it

Open the file `.env.local` in the app's folder and add these lines (the first two
are required; leave the others out):

```
ASSISTANT_LLM_PROVIDER=openai-compatible
ASSISTANT_LLM_MODEL=qwen3:8b
```

Only if you need them:

```
ASSISTANT_LLM_BASE_URL=http://localhost:11434/v1
ASSISTANT_LLM_TIMEOUT_MS=300000
```

`ASSISTANT_LLM_TIMEOUT_MS` is how long the replay waits for an answer, in thousandths
of a second. **300000 is five minutes.** Why that number: the first question after a
model is loaded also pays for loading it into memory, and a question with a
photograph in it makes the model read the picture first, which is slower than reading
text. The old figure, 180000 (three minutes), was chosen for text questions on a
laptop with no graphics card, and a picture question on a bigger model can pass it
and be reported as a failure when it was only slow. **Five minutes is a reasoned
guess, not a measured figure**: after the first picture runs, set it to about double
the slowest honest answer you saw. Raise it if you see "did not answer within"
messages; lower it for text-only runs on the gaming PC, where 180000 is plenty.
**It governs the replay (`scripts/assistant-eval-replay.mjs`), not the app:** the app
gives the model at most 25 seconds a step and then lets the keyword reader answer,
whatever this says. On this laptop the model will often be slower than that, so
the app will mostly answer the old way here; the replay is how to judge a model on
it. The gaming PC's graphics card is what brings a step under 25 seconds.

Then restart the app (stop and start `next dev`). To go back, delete the two lines.

## What a problem looks like

| You see | It means | Do this |
|---|---|---|
| "could not be reached … Is it running?" | Ollama is not running. | Start **Ollama** from the Start menu (on a Mac, from Applications), or run `ollama serve`. |
| "does not know …" | That model is not downloaded. | Run `ollama pull` with the same name as `ASSISTANT_LLM_MODEL`. |
| "did not answer within N seconds" | Too slow for the wait you set. Seen in the replay, not the app. | Raise `ASSISTANT_LLM_TIMEOUT_MS` for the replay, or try a smaller model. |
| "was not valid JSON" | The model garbled its answer. Small models do. | Nothing to fix; the keyword reader answers. Tell whoever reads the replay. |

## The live shelter app: the Pi asks the model, across your home network

**No tunnel is needed.** The live app is drawn by the **Pi**, not by Cloudflare:
Cloudflare only passes each request through the Pi's tunnel and takes over when the
Pi is down (`docs/pi-hosting.md`). So the question goes from the Pi to the model
machine across your own home network, and the text people type never leaves your
house on its way to the model. Only while the Pi is down does Cloudflare draw the
page, and then the keyword reader answers, the same as when the model machine is
off. Why this and not a second tunnel: `docs/decisions/2026-10-30-assistant-local-model-reachable.md`.

**Before you start:** the model machine must be on the **same home network as the
Pi**. On the model machine, in PowerShell:

```powershell
ping lanna-pi.local
```

You should see `Reply from 192.168.68.102` (or another `192.168.68.` address). If
it says it could not find the host, the two are not on the same network: stop here
and ask Claude.

### Step 5. Let Ollama answer the network, not just its own machine

Out of the box Ollama only answers the computer it runs on. **On Windows**, on the
model machine, in PowerShell:

```powershell
setx OLLAMA_HOST 0.0.0.0:11434
```

You should see `SUCCESS: Specified value was saved.` Then **quit Ollama** (right-click
its llama icon by the clock, **Quit Ollama**) and start it again from the Start menu.
If Windows asks whether to let Ollama through the firewall, tick **Private networks**
only and click **Allow**.

**On a Mac**, `setx` does not exist. In Terminal type:

```bash
launchctl setenv OLLAMA_HOST 0.0.0.0:11434
```

It prints nothing when it works. Then **quit Ollama** (click the llama in the bar at
the top of the screen, then **Quit Ollama**) and open it again from Applications. If
the Mac asks whether to let Ollama accept incoming connections, click **Allow**. This
setting is forgotten when the Mac restarts, so type the line again after a restart
(Ollama's own FAQ gives this as the way for the Mac app). Steps 6 and 7 below are
written for Windows; on a Mac the firewall is under **System Settings → Network →
Firewall**, and Step 7 (the router) is the same.

### Step 6. Let the Pi through the firewall

Open PowerShell **as administrator** (right-click PowerShell, **Run as administrator**)
and type:

```powershell
New-NetFirewallRule -DisplayName "Ollama from the Pi" -Direction Inbound -Protocol TCP -LocalPort 11434 -RemoteAddress 192.168.68.102 -Action Allow
```

You should see a block of text that includes `Status : The rule was parsed successfully from
the store.` This lets the Pi, and only the Pi, ask the model.

### Step 7. Give the model machine an address that does not change

Your router hands out addresses and can change them. In the router's app, find the
model machine in the list of devices and choose **reserve address** (the wording
differs by router). Write the address down; it looks like `192.168.68.50`. **This is
a change to your router, so it is yours to make.**

### Step 8. Check the Pi can reach the model

From this computer:

```powershell
ssh lutan@lanna-pi.local
```

Then on the Pi, with your model machine's address in place of `192.168.68.50`:

```bash
curl -s http://192.168.68.50:11434/v1/models
```

You should see text containing `qwen3:8b` (or whichever model you pulled). If nothing
comes back for ten seconds, the model machine is asleep or Step 5 or 6 did not take.

### Step 9. Tell the live app to use it

Still on the Pi, open the Pi's own settings file:

```bash
nano ~/Animal_Shelter_App/.env.deploy.production
```

Add these three lines at the bottom, with your address:

```
ASSISTANT_LLM_PROVIDER=openai-compatible
ASSISTANT_LLM_MODEL=qwen3:8b
ASSISTANT_LLM_BASE_URL=http://192.168.68.50:11434/v1
```

Save with **Ctrl+O**, **Enter**, then leave with **Ctrl+X**. Then:

```bash
cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh
```

It ends by restarting the app. **Put these lines in the Pi's copy only, never in the
copy on this computer**: that one is uploaded to Cloudflare, which cannot reach your
house and would make people wait for a model it can never find while the Pi is down.

To go back, delete the three lines and run `deploy-pi.sh` again.

**What you should see:** the Step 8 check answering is the proof the road is open.
In the app, the assistant still answers every sentence. The app does not yet show
whether the model or the keyword reader answered a sentence; it records the model's
name on each confirmed change, but no screen shows it yet.

## What happens when the machine is off

**Measured on 2026-10-30** with the app's own code, on Node as the Pi runs it:

| The model machine is | The assistant waits | Then |
|---|---|---|
| On, with Ollama running | the model's own time, at most 25 seconds a step | the model's draft |
| On, Ollama not running | about a fifth of a second | the keyword reader answers |
| Asleep or switched off | about 11 seconds | the keyword reader answers |
| Too slow (over 25 seconds a step) | 25 seconds | the keyword reader answers |

So nothing ever stops, but **while the machine sleeps every sentence waits about
11 seconds** before the keyword reader answers. The app does not yet remember that
the model was missing a moment ago.

## The machine stays on: decided, and what it means in practice

**You decided this on 6 November 2026: the model machine is ALWAYS ON.** It is
recorded here so nobody asks you again. The three choices that used to stand in
this spot — leave it on, wake it over the network, or accept that it is sometimes
asleep — are closed, and always-on is the one you picked.

What it means in practice, on the day the machine exists:

- **It is never put to sleep and never shut down.** Not at night, not when nobody
  is at the desk. In Windows, Settings → System → Power, set both **Screen** and
  **Sleep** to **Never** while it is plugged in. The screen may switch itself off;
  the computer may not.
- **So the 11-second wait in the table above never happens.** That wait is what a
  sleeping machine costs, and an always-on machine does not pay it. The Director
  asks the assistant at night from her desk and all day from her phone, and she
  gets the model every time rather than the keyword reader.
- **Wake-on-LAN is not needed and is not being set up.** It only ever existed as a
  way round sleeping, and nothing sleeps.
- **The cost is the idle power draw, and it is not zero.** A gaming PC left on
  around the clock is the real ongoing cost of keeping this in house. That is the
  trade: the shelter's text never leaves your house, and the electricity is what
  it costs.
- **The keyword reader stays exactly as it is.** It is still there for the minutes
  after a restart, a Windows update or a power cut, so nothing ever stops.
  Always-on removes the ordinary wait, not the safety net.

**None of this is set up yet, and it waits on one thing only: the machine itself
existing** (backlog item `#z04wr` — the gaming PC with a current-generation NVIDIA
card and 16 GB of its own memory). Until then the spare i7 laptop stays the
build-and-measure box and is not the host, so it is not expected to be on. There
is nothing to do about always-on before the PC arrives.

## What the swap changes in the prompt

Each question carries 12 tool descriptions, about 6,600 characters (roughly 1,700
to 2,200 tokens, an estimate not a count by the model's own tokenizer). On a laptop
without a graphics card that reading time is most of the wait.
