# `pickling-penguins`

Replaces Pi's "Working..." status with random messages such as
"Pickling penguins...". Just for fun.

## Installing

From the repository root, run the following command.

```sh
make install ARGS=pickling-penguins

# Or
./run/install picking-penguins
```

Use `/reload` in an existing Pi session. There are no settings or commands
to configure.

## What it does

When the agent starts, the extension pairs a random present participle with a
random noun. With 100 participles and 106 nouns, it can generate 10,600
messages, such as "Flambéing the singularity..." and "Schlepping
doppelgängers...".
