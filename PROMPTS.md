# Design & Engineering Prompts Log

Key architectural specifications and prompts used to construct ForgeCart:

1. **System & Stack Prompt**: Build an Autonomous E-Commerce Builder in JavaScript using React, Vite, Tailwind CSS, Express, MongoDB/Mongoose, JWT/bcryptjs, Zod, EJS, fs-extra, Prettier, and archiver, outputting an independent runnable MERN e-commerce ZIP.
2. **Dependency Engine Specification**: Implement `resolveDependencies(selectedModules)` using topological sorting and 3-color cycle detection to automatically resolve transitive prerequisites (e.g., `payments` -> `auth, products, cart, orders, payments`), record `Required by ...` reasons, and reject unknown or cyclic modules.
3. **Code Generation Pipeline**: Validate configuration via Zod, copy base skeleton, render module EJS templates, merge route/provider/navigation markers cleanly, synthesize `.env.example` and `README.md` dynamically, format with Prettier, archive deterministically, stream via authorized token, and remove temporary directories.
4. **Generated Store End-to-End Flow**: Ensure the generated MERN storefront supports Browse Products -> Add to Cart -> Checkout -> Create Order (referencing User and Product) -> Test/Mock Payment confirmation with explicit simulation notices.
