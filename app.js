const express = require("express");
const cors = require("cors");
const multer = require("multer");
const app = express();
const Joi = require("joi");
const mongoose = require("mongoose")
require("dotenv").config();
app.use(express.static("public"));
app.use(express.json());
app.use(cors());

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "./public/images/");
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    },
});

const upload = multer({ storage: storage });

mongoose
    .connect(process.env.MONGODB_URL)
    .then(() => {
        console.log("connected to mongodb");
    })
    .catch((error) => {
        console.log("couldn't connect to mongodb", error);
    });

const dreamSchema = new mongoose.Schema({
    title: String,
    description: String,
    type: String,
    location: String,
    img_name: String,
    yes_count: Number
});

const Dream = mongoose.model("Dream", dreamSchema);

app.get("/api/dreams", async(req,res)=>{
    const dreams = await Dream.find().sort({ yes_count: -1, _id: 1 });
    res.send(dreams);
});

app.get("/api/dreams/:id", async(req,res)=>{
    const dream = await House.findbyID(req.params.id);
    res.send(dream);
    });

app.post("/api/dreams/:id/share", async(req,res)=>{
    const dream = await Dream.findByIdAndUpdate(
        req.params.id,
        {$inc: {yes_count: 1}},
        {new: true}
    );

    if(!dream){
        res.status(404).send("Dream not found");
        return;
    }

    res.status(200).send(dream);
});

app.post("/api/dreams", upload.single("img_name"), async(req, res)=> {
    const result = validateDream(req.body);

    if(result.error){
        console.log("Error in validation");
        res.status(400).send(result.error.details[0].message);
        return;
    }

    const dream = new Dream ({
        title:req.body.title,
        description:req.body.description,
        type:req.body.type,
        location:req.body.location || "",
        img_name: req.file ? `/images/${req.file.filename}` : "",
        yes_count: "0",
    });

    if (req.file){
        dream.main_image = req.file.filename;
    }

    const newDream = await dream.save();

    res.status(200).send(newDream);
    console.log("Passed Validation");
});

app.put("/api/dreams/:id", upload.single("img_name") , async(req,res)=>{
    console.log("In put");

    const result = validateDream(req.body);

    if(result.error){
        console.log("Error in validation");
        res.status(400).send(result.error.details[0].message);
        return;
    }

    const fieldsToUpdate = {
        title : req.body.title,
        description : req.body.description,
        type : req.body.type,
        location : req.body.location || ""
    }
    if(req.file){
        fieldsToUpdate.main_image = req.file.filename;
    }

    const success = await Dream.updateOne({_id:req.params.id},fieldsToUpdate);
    
    if(!success) {
        res.status(404).send("Dream not found");
        return;
    }

    const dream = await Dream.findById(req.params.id);
    res.status(200).send(dream);

});

app.delete("/api/dreams/:id", async(req,res)=>{
    const dream = await Dream.findByIdAndDelete(req.params.id);

    if(!dream){
        res.status(404).send("The dream you tried deleting is not avaliable.");
        return;
    }

    res.status(200).send(dream);

    });

const validateDream = (dream) => {
    const schema = Joi.object({
        title:Joi.string().min(4).required(),
        description:Joi.string().min(0),
        type:Joi.string().valid("Short-term", "Long-term", "Destination", "Time Sensitive").required(),
        location:Joi.when("type", {
            is: "Destination",
            then: Joi.string().trim().min(2).required(),
            otherwise: Joi.string().allow("")
        }),
    });
    return schema.validate(dream);
}

//listen to incoming requests
app.listen (3001, ()=>{
    console.log("Server is up and running");
});