# nestArch

A NestJS backend project using Domain-Driven Design (DDD) and Hexagonal (Ports & Adapters) architecture.

## Structure

- `src/` — Main source code
  - `main.ts`, `app.module.ts` — NestJS entry point
  - `modules/` — Feature modules (e.g., orders)
    - `domain/` — Entities, value objects, ports (in/out)
    - `application/` — Application services
    - `adapters/` — Inbound (controllers) and outbound (repositories, persistence)
    - `orders.module.ts` — Module definition
  - `shared/` — Shared domain logic (e.g., errors)
- `.github/` — Copilot instructions
- `test/` — Tests

## Example: Orders Module
- `domain/entities/order.entity.ts`
- `domain/value-objects/order-id.vo.ts`
- `domain/ports/in/pay-order.usecase.ts`
- `domain/ports/out/order.repository.ts`
- `application/services/pay-order.service.ts`
- `adapters/in/http/order.controller.ts`
- `adapters/out/persistence/order.inmemory.repository.ts`

## Getting Started
1. Install dependencies: `npm install`
2. Run the app: `npm run start:dev`

---
This project is a template for scalable, maintainable NestJS backends using DDD and Hexagonal principles.
