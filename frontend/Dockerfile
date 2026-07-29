# Stage 1: Build App
FROM node:20-alpine as build
WORKDIR /frontend

# Copy dependencies definitions
COPY package.json package-lock.json ./
RUN npm ci

# Copy source code and build
COPY . .
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine as final
COPY --from=build /frontend/dist /usr/share/nginx/html

# Copy custom nginx conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
