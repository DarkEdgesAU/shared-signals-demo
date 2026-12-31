# Who else needs to know?

A page about one question: something happens to somebody's account at one place. What are the other services told, and what can they do with it?

https://darkedgesau.github.io/shared-signals-demo/

You choose what happens to Alex: somebody takes over the account, a phone is lost, a password turns up in a leak. Your browser plays both sides. It signs each event as the provider, and checks it as the other service before it believes it. Each event is a card that opens to every field, explained. There is no server, and nothing is sent anywhere.

```
node --test test/*.test.mjs                    # every scenario, and what the service refuses
node serve.mjs                                 # then open http://localhost:8080
```

| Scenario | Signals |
| --- | --- |
| Somebody takes over the account | `recovery-activated`, `recovery-completed`, `risk-level-change`, `credential-change`, `recovery-reversed`, `session-revoked` |
| Alex loses their phone | `recovery-activated`, `recovery-granted`, `recovery-completed`, `credential-change`, `recovery-cancelled` |
| Alex's password is in a leak | `credential-compromise`, `credential-change`, `session-revoked` |
| Alex changes jobs | `token-claims-change`, `session-revoked` |
| Alex leaves a laptop on the train | `session-revoked` |
| Alex goes on leave, and then leaves | `account-disabled`, `account-enabled`, `account-purged`, `session-revoked`, `identifier-recycled` |
| Is anybody listening? | `verification` |

These aren't all the events there are: CAEP and RISC have more, such as a device that no longer meets the rules.

## Where the events come from

- [Shared Signals Framework](https://openid.net/specs/openid-sharedsignals-framework-1_0-final.html), [CAEP](https://openid.net/specs/openid-caep-1_0-final.html) and [RISC](https://openid.net/specs/openid-risc-1_0-final.html), by the OpenID Foundation.
- [OpenID Recovery Events](https://trustaige.github.io/openid-recovery-events/), a draft by Trustaige Limited, for how a recovery ended. It was [proposed to the working group](https://github.com/openid/sharedsignals/issues/371) and isn't adopted, so its events have made-up addresses here, under `schemas.example.com`.

What a service does with a signal is its own choice. `site/signals.js` has one sensible answer.

`site/panel/` is the panel of cards. It knows nothing of signals, and the [AMEP demo](https://github.com/DarkEdgesAU/amep-demo) has the same files.

This is an independent demonstration. It isn't certified or endorsed by the OpenID Foundation.
