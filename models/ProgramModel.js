import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types

const programSchema = new mongoose.Schema({
    code : {
        type : String,
        unique : true,
        uppercase : true,
        trim : true
    },
    name : {
        type : String,
        trim : true
    },
    departmentId :{
        type : ObjectId,
        ref : "Department"
    },
    degreeLevel :{
        type : String,
        enum : ["BS", "MS", "PhD"]
    },
    durationYears : {
        type : Number
    },
    status : {
        type : String,
        default : "Active"

    }

},{
    timestamps : true
})

export default mongoose.model("Program", programSchema)