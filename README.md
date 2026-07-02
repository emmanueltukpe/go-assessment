# NestJS In-Memory Message Broker with Bun

A high-performance, in-memory Publish-Subscribe (Pub/Sub) message broker implemented using NestJS and executed on the **Bun** runtime.

---

## Technical Architecture

The project consists of three core structural elements packaged inside a modular NestJS workspace (`BrokerModule`):

```mermaid
graph TD
    Publisher[PublisherService] -->|publish| Broker[BrokerService]
    Broker -->|notify| Subscriber1[Subscriber 1]
    Broker -->|notify| Subscriber2[Subscriber 2]
    Subscriber1 -->|pull new messages| Broker
    Subscriber2 -->|pull new messages| Broker
```

### 1. The Broker (`BrokerService`)

- **Message Storage**: An append-only array storing messages in chronological order.
- **Subscription Management**: Maintains a set of active subscribers. Subscribing is **idempotent** (repeated subscriptions are ignored).
- **Notification Engine**: When a message is published, the broker calls a lightweight `notify()` method on all registered subscribers.

### 2. The Subscriber (`Subscriber`)

- **State Management**: Each subscriber keeps track of its own position in the log using an independent `offset`.
- **Processing Queue**: Contains an internal FIFO queue (`messageQueue`) that ensures messages are processed sequentially in the exact order they were published (FIFO), even if the message handler is asynchronous.
- **Idempotent Queueing**: Tracks the highest queued message offset (`queuedOffset`) to prevent double-inserting messages into the queue when receiving concurrent notifications.

### 3. The Publisher (`PublisherService`)

- Acts as the client facing component to write single or multiple messages to the broker.

---

## Offset Management Logic

The broker routes messages using a **push-to-notify, pull-to-retrieve** pattern. Here is how it operates:

1. **Append-only Log**: Every message published receives a sequential numeric `offset` starting from `0`.
2. **Notification Trigger**: On publish or on subscriber registration, `broker.subscribe()` and `broker.publish()` notify the subscribers.
3. **Retrieve Messages**: The subscriber checks if there are new messages starting from its current `queuedOffset`.
4. **Sequential Execution**: Messages are placed in the subscriber's internal `messageQueue`. An active processing loop dequeues and processes them one-by-one, incrementing `this.offset` only _after_ successful processing.
5. **Historical Catch-up**: Because the subscriber maintains its own starting offset (initially `0`), when a new subscriber joins, it automatically fetches and processes all historical messages starting from offset `0`, satisfying the requirement to consume every message exactly once.

---

## Why Bun?

[Bun](https://bun.sh) is a modern, fast, all-in-one JavaScript runtime. It was chosen for the following key features:

- **Ultra-fast Cold Starts**: Bun's startup time is significantly lower than Node.js, making server bootstrap and script execution instantaneous.
- **Out-of-the-box TypeScript**: Runs `.ts` files directly (e.g. `bun run src/demo.ts` and `bun test`) without requiring heavy transpilations or wrappers like `ts-node`.
- **Blazing Fast Test Runner**: `bun test` is a built-in test runner that is compatible with Jest matches and syntax, running unit and integration tests in milliseconds (the test suite runs in under 300ms).
- **Package Manager**: `bun install` resolves and installs dependencies much faster than standard npm.

---

## Running the Project

### Project Installation

Install all dependencies using Bun:

```bash
bun install
```

### Run the Execution Sequence Demo

The application includes a standalone script that initializes the broker/publisher, publishes 5 messages, registers Subscriber 1, publishes 5 more, registers Subscriber 2, and validates log execution:

```bash
bun run src/demo.ts
```

### Run the Tests

Execute the unit and integration tests using Bun's native test runner:

```bash
# Run unit & integration tests
bun test

# Run e2e tests
bun test ./test/app.e2e-spec.ts
```
