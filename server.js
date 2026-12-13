import app from './src/app.js';
import dotenv from 'dotenv';
import connectDB from './src/config/DB.js';

dotenv.config();

const startServer = async () => {
    await connectDB();

    const port = process.env.PORT || 3000;
    app.listen(port, "0.0.0.0", () => {
        console.log(`Server running on port ${port}`);
    });
};

startServer().catch((error) => {
    console.error('Unable to start server:', error);
    process.exitCode = 1;
});