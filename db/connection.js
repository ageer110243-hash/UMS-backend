import mongoose from "mongoose";

const Connection = async () => {
    try {
        await mongoose.connect(process.env.MONGO_DB)
        console.log("Mongodb connected")
    } catch (error) {
        console.log(error)
    }
}
export default Connection