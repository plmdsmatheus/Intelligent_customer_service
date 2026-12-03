FROM node:24-alpine

WORKDIR /app
# node_modules pertence ao usuário "node" (UID 1000), que executa o Vite
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

COPY --chown=node:node . .

EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
