# Ledger MS
[![Ask DeepWiki](https://devin.ai/assets/askdeepwiki.png)](https://deepwiki.com/DhirajBro1/Ledger-MS)

Ledger MS is an offline-first, mobile-first ledger management application designed for businesses to track customer transactions and balances. Built with Expo (React Native) for the frontend and an Express.js backend, it provides seamless cloud synchronization, ensuring your data is safe and accessible across devices.

## Features

- **Offline-First Architecture**: Add customers and transactions even without an internet connection. All data is stored locally on the device.
- **Automatic Cloud Sync**: Data automatically syncs with the remote server when an internet connection is available.
- **User Authentication**: Secure registration and login for business owners.
- **Customer Management**: Easily add, search, and view a list of all your customers.
- **Transaction Tracking**: Log credit (payments received) and debit (goods/services provided) entries for each customer.
- **Real-time Balance Calculation**: Automatically calculates and displays the total due amount for each customer.
- **Ledger Printing**: Generate and print a professional ledger statement for any customer directly from the app.
- **Light & Dark Mode**: A modern UI with support for both light and dark themes, which can be set manually or follow the system preference.

## Tech Stack

- **Frontend**: React Native, Expo, Expo Router, TypeScript
- **Backend**: Node.js, Express.js, Mongoose
- **Database**: MongoDB
- **Authentication**: JSON Web Tokens (JWT)
- **Deployment**: Render

## Project Structure

```
.
├── app/              # Expo Router file-based routes for the mobile app
│   ├── (tabs)/       # Main application screens (Home, Customers, Profile)
│   ├── auth/         # Authentication screens (Login, Register)
│   └── customer/     # Customer detail and ledger screen
├── backend/          # Express.js backend server
├── components/       # Reusable React components
├── lib/              # Core application logic, stores, and context providers
└── scripts/          # Development utility scripts
```

## Local Development Setup

Follow these steps to run the application locally for development.

### Prerequisites

- Node.js (v18 or higher)
- npm or a compatible package manager
- A MongoDB database instance (e.g., a free cluster from [MongoDB Atlas](https://www.mongodb.com/cloud/atlas))

### Installation & Setup

1.  **Clone the Repository**
    ```bash
    git clone https://github.com/dhirajbro1/ledger-ms.git
    cd ledger-ms
    ```

2.  **Install Dependencies**
    Install dependencies for both the frontend and backend.
    ```bash
    # Install frontend dependencies
    npm install

    # Install backend dependencies
    npm install --prefix backend
    ```

3.  **Configure Backend**
    Create a `.env` file in the `backend/` directory and add your environment variables.
    ```
    # backend/.env
    MONGODB_URI="your_mongodb_connection_string"
    JWT_SECRET="your_long_random_jwt_secret"
    ```

4.  **Run the Development Server**
    This command starts both the Expo Metro server for the frontend and the Express server for the backend concurrently.
    ```bash
    npm run dev
    ```
    - The backend API will run on `http://localhost:5000`.
    - The Expo development server will start, providing options to open the app in a simulator, emulator, or on a physical device via the Expo Go app.

    > **Note**: For testing on a physical device, you may need to replace `localhost` in `process.env.EXPO_PUBLIC_API_URL` (located in `app/(tabs)/customers.tsx` and other files) with your computer's local network IP address (e.g., `http://192.168.1.10:5000`).

## Backend Deployment on Render

This project includes a `render.yaml` file for easy deployment of the backend to [Render](https://render.com/).

1.  **Push to GitHub**: Make sure your code is pushed to a GitHub repository.

2.  **Create a Blueprint Service on Render**:
    - In your Render dashboard, create a new **Blueprint** service.
    - Connect the GitHub repository for this project. Render will automatically detect and apply the settings from `render.yaml`.

3.  **Add Environment Variables**:
    - In the service settings on Render, add the following environment variables:
      - `MONGODB_URI`: Your MongoDB connection string.
      - `JWT_SECRET`: Your secure JWT secret key.

4.  **Deploy**:
    - Trigger a deployment. Once complete, Render will provide a public URL for your backend (e.g., `https://ledger-ms-backend.onrender.com`).

5.  **Configure Frontend for Production**:
    - Before building your mobile app for production, you must set the `EXPO_PUBLIC_API_URL` variable to your new Render backend URL. You can do this by creating a `.env.production` file in the root of the project or by setting it in your build environment.
    - If this step is missed, the built app will not be able to communicate with the cloud backend.