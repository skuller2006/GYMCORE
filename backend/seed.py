import asyncio
import uuid
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine, Base
from app.core.security import hash_password
from app.core.config import settings
import app.models  # Register all models for metadata
from datetime import date, timedelta
from app.models.user import Role, User, UserRole
from app.models.membership import MembershipPlan, Subscription
from app.models.member import Member
from app.models.payment import Payment, Invoice, InvoiceItem
from app.models.expense import ExpenseCategory
from app.models.settings import GymSettings
from app.models.workout import Exercise


async def seed_data():
    # 0. Ensure tables exist
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print(" Verified and created database schema.")

    async with AsyncSessionLocal() as db:
        print("🌱 Starting database seeding...")

        # 1. Seed Roles
        roles_data = [
            ("admin", "Gym Owner / Administrator with full system privileges"),
            ("receptionist", "Front desk staff managing members, subscriptions, and receipts"),
            ("trainer", "Fitness trainer creating and tracking client workout plans"),
            ("member", "Gym member accessing personal workouts, progress, and invoices"),
        ]

        role_map = {}
        for name, desc in roles_data:
            stmt = select(Role).where(Role.name == name)
            res = await db.execute(stmt)
            role = res.scalar_one_or_none()
            if not role:
                role = Role(name=name, description=desc)
                db.add(role)
                await db.flush()
                print(f"Created role: {name}")
            role_map[name] = role

        # 2. Seed Admin User
        admin_email = settings.SEED_ADMIN_EMAIL
        stmt = select(User).where(User.email == admin_email)
        res = await db.execute(stmt)
        admin_user = res.scalar_one_or_none()

        if not admin_user:
            admin_user = User(
                email=admin_email,
                hashed_password=hash_password(settings.SEED_ADMIN_PASSWORD),
                full_name=settings.SEED_ADMIN_NAME,
                phone="+919876543210",
                is_active=True,
                is_superuser=True,
            )
            db.add(admin_user)
            await db.flush()

            user_role = UserRole(user_id=admin_user.id, role_id=role_map["admin"].id)
            db.add(user_role)
            await db.flush()
            print(f"Created seed admin: {admin_email} / {settings.SEED_ADMIN_PASSWORD}")
        else:
            print("Seed admin already exists.")

        # Seed Receptionist
        rec_email = "reception@gymcore.local"
        if not (await db.execute(select(User).where(User.email == rec_email))).scalar_one_or_none():
            rec_user = User(
                email=rec_email,
                hashed_password=hash_password("Staff@12345"),
                full_name="Pooja Verma (Front Desk)",
                phone="+919876543220",
                is_active=True,
                is_superuser=False,
            )
            db.add(rec_user)
            await db.flush()
            db.add(UserRole(user_id=rec_user.id, role_id=role_map["receptionist"].id))
            print(f"Created demo receptionist: {rec_email}")

        # Seed Trainer
        tr_email = "trainer@gymcore.local"
        if not (await db.execute(select(User).where(User.email == tr_email))).scalar_one_or_none():
            tr_user = User(
                email=tr_email,
                hashed_password=hash_password("Trainer@12345"),
                full_name="Suresh Kumar (Trainer)",
                phone="+919876543230",
                is_active=True,
                is_superuser=False,
            )
            db.add(tr_user)
            await db.flush()
            db.add(UserRole(user_id=tr_user.id, role_id=role_map["trainer"].id))
            print(f"Created demo trainer: {tr_email}")

        # Seed Member
        mem_email = "member@gymcore.local"
        if not (await db.execute(select(User).where(User.email == mem_email))).scalar_one_or_none():
            mem_user = User(
                email=mem_email,
                hashed_password=hash_password("Member@12345"),
                full_name="Arjun Mehra (Member)",
                phone="+919876543240",
                is_active=True,
                is_superuser=False,
            )
            db.add(mem_user)
            await db.flush()
            db.add(UserRole(user_id=mem_user.id, role_id=role_map["member"].id))
            print(f"Created demo member: {mem_email}")

        # 3. Seed Standard Membership Plans
        plans_data = [
            {
                "name": "Monthly Cardio & Fitness",
                "description": "30 days full access to cardio zone and machine workout equipment",
                "duration_days": 30,
                "base_price_paise": 200000,  # 2,000 INR
                "joining_fee_paise": 50000,   # 500 INR
                "benefits": ["Access to all cardio equipment", "Access to workout machines", "General trainer consultation", "Locker access"],
            },
            {
                "name": "Quarterly Strength & Cardio",
                "description": "90 days access with personalized initial workout plan",
                "duration_days": 90,
                "base_price_paise": 550000,  # 5,500 INR
                "joining_fee_paise": 0,
                "benefits": ["All Monthly benefits", "1 free workout plan review", "Priority support"],
            },
            {
                "name": "Half-Yearly Machine Fit",
                "description": "180 days uninterrupted access to gym floor",
                "duration_days": 180,
                "base_price_paise": 1000000, # 10,000 INR
                "joining_fee_paise": 0,
                "benefits": ["All Quarterly benefits", "Monthly workout plan adjustments", "Flexible freeze policy up to 14 days"],
            },
            {
                "name": "Annual Core Elite",
                "description": "365 days full access - Best value for long-term health commitments",
                "duration_days": 365,
                "base_price_paise": 1800000, # 18,000 INR
                "joining_fee_paise": 0,
                "benefits": ["All Half-Yearly benefits", "Dedicated personal trainer assignment", "Up to 30 days membership freeze", "Free guest passes (2/year)"],
            },
        ]

        for p in plans_data:
            stmt = select(MembershipPlan).where(MembershipPlan.name == p["name"])
            res = await db.execute(stmt)
            if not res.scalar_one_or_none():
                plan = MembershipPlan(
                    name=p["name"],
                    description=p["description"],
                    duration_days=p["duration_days"],
                    base_price_paise=p["base_price_paise"],
                    joining_fee_paise=p["joining_fee_paise"],
                    benefits=p["benefits"],
                    is_active=True,
                )
                db.add(plan)
                print(f"Created membership plan: {p['name']}")

        # 4. Seed Expense Categories (Strictly NO equipment repair or maintenance)
        expense_cats = [
            ("Rent", "Gym premises monthly rental lease"),
            ("Electricity", "Commercial power bills and HVAC utility"),
            ("Utilities", "Water supply, internet, and municipal utilities"),
            ("Salaries", "Trainer, receptionist, and cleaner remuneration"),
            ("Marketing", "Local flyers, social media ads, and branding"),
            ("Cleaning & Sanitation", "Disinfectants, towels, soap, and housekeeping materials"),
            ("General Supplies", "Office stationery, receipt rolls, first-aid box supplies"),
            ("Other Operating Expenses", "Miscellaneous standard operational expenses"),
        ]

        for cat_name, cat_desc in expense_cats:
            stmt = select(ExpenseCategory).where(ExpenseCategory.name == cat_name)
            res = await db.execute(stmt)
            if not res.scalar_one_or_none():
                db.add(ExpenseCategory(name=cat_name, description=cat_desc, is_active=True))
                print(f"Created expense category: {cat_name}")

        # 5. Seed Gym Profile Settings
        default_settings = [
            ("gym_profile", {
                "name": "GYMCORE Fitness Center",
                "tagline": "Precision Cardio & Machine Conditioning",
                "address": "Plot 42, Silicon Valley High Street, Financial District",
                "city": "Hyderabad",
                "phone": "+91 98765 43210",
                "email": "contact@gymcore.local",
                "currency": settings.DEFAULT_CURRENCY,
                "timezone": settings.DEFAULT_TIMEZONE,
                "tax_identifier": "36AAAAA0000A1Z5",
                "tax_rate_percent": 18,
            }),
            ("membership_rules", {
                "allow_early_renewal": True,
                "early_renewal_default_start": "expiry_date", # or 'immediate'
                "max_freeze_days_per_year": 30,
                "min_freeze_duration_days": 7,
                "extend_expiry_on_freeze": True,
                "expiry_reminder_days": [7, 3, 1, 0],
            }),
            ("invoice_config", {
                "prefix": "GC-INV-",
                "next_number": 1001,
            })
        ]

        for key, val in default_settings:
            stmt = select(GymSettings).where(GymSettings.key == key)
            res = await db.execute(stmt)
            if not res.scalar_one_or_none():
                db.add(GymSettings(key=key, value=val))
                print(f"Created setting: {key}")

        # 6. Seed Machine-Based Exercise Library
        exercises_data = [
            # Chest
            ("Seated Chest Press", "chest", "Targets pectoralis major using guided horizontal press machine", "Chest, Anterior Deltoid", "Sit upright, adjust seat height so handles align with mid-chest. Press forward smoothly.", "Chest Press Machine", "beginner"),
            ("Pec Deck Fly", "chest", "Machine fly isolating inner chest and pectoral fibers", "Chest", "Keep elbows slightly bent. Bring pads/handles together in front of chest.", "Pec Fly / Rear Delt Machine", "beginner"),
            ("Incline Machine Chest Press", "chest", "Guided incline press focusing on upper pectoral region", "Upper Chest, Triceps", "Position seat, grip handles, push upward along guided plane.", "Incline Chest Press Machine", "intermediate"),

            # Back
            ("Lat Pulldown (Wide Grip)", "back", "Vertical pulling machine exercise for latissimus dorsi width", "Lats, Biceps", "Sit with thighs under pads. Pull bar down smoothly to upper chest. Squeeze lats.", "Lat Pulldown Machine", "beginner"),
            ("Seated Cable Row", "back", "Horizontal row for middle back thickness and rhomboids", "Middle Back, Rhomboids, Lats", "Keep back straight, pull handle towards abdomen, squeezing shoulder blades together.", "Seated Cable Row Machine", "beginner"),
            ("Assisted Pull-Up", "back", "Counter-weighted machine assisting bodyweight pull-up movement", "Lats, Biceps, Upper Back", "Select appropriate counterweight. Step on platform and pull chin above bar.", "Assisted Dip & Pull-Up Machine", "intermediate"),

            # Shoulders
            ("Seated Shoulder Press Machine", "shoulders", "Overhead press for anterior and lateral deltoids", "Deltoids, Triceps", "Adjust seat so handles start at shoulder height. Press vertically.", "Overhead Shoulder Press Machine", "beginner"),
            ("Machine Lateral Raise", "shoulders", "Deltoid isolation for lateral shoulder caps", "Lateral Deltoid", "Rest elbows against pads, raise arms to shoulder level with controlled tempo.", "Lateral Raise Machine", "intermediate"),
            ("Reverse Pec Deck Fly", "shoulders", "Posterior deltoid and upper back isolation", "Rear Deltoids", "Face into seat back, grip horizontal handles, push back until arms are aligned.", "Pec Fly / Rear Delt Machine", "beginner"),

            # Legs
            ("Seated Leg Press 45-Degree", "legs", "Heavy compound leg workout for quadriceps, hamstrings, and glutes", "Quadriceps, Glutes, Hamstrings", "Place feet shoulder-width on carriage plate. Lower platform slowly to 90 degrees, press up.", "45-Degree Leg Press Machine", "intermediate"),
            ("Leg Extension Machine", "legs", "Direct quadriceps isolation exercise", "Quadriceps", "Align knees with machine pivot point. Extend lower legs until knees are almost straight.", "Seated Leg Extension Machine", "beginner"),
            ("Seated Hamstring Leg Curl", "legs", "Posterior leg isolation focusing on hamstring flexion", "Hamstrings", "Secure thigh pad tightly. Curl legs down and backwards toward seat.", "Leg Curl Machine", "beginner"),
            ("Standing Calf Raise Machine", "legs", "Gastrocnemius and calf isolation", "Calves", "Place balls of feet on platform, rest shoulder pads comfortably, raise heels fully.", "Standing Calf Machine", "beginner"),

            # Arms
            ("Cable Triceps Pushdown", "arms", "Triceps extension using cable stack and rope/bar", "Triceps", "Pin elbows to ribs, press rope downwards until full triceps contraction.", "Cable Cross / Pulley Station", "beginner"),
            ("Machine Biceps Preacher Curl", "arms", "Strict isolation curl targeting biceps brachii", "Biceps", "Rest upper arms flat on slanted pad, curl handles up toward chin.", "Biceps Preacher Curl Machine", "beginner"),

            # Core
            ("Machine Abdominal Crunch", "core", "Resisted spinal flexion for rectus abdominis development", "Abdominals", "Secure feet under rollers, hold handles, crunch forward curling torso.", "Abdominal Crunch Machine", "beginner"),
            ("Rotary Torso Machine", "core", "Controlled rotational machine exercise for obliques", "Obliques", "Sit upright, rotate torso smoothly against weighted resistance.", "Rotary Torso Machine", "intermediate"),

            # Cardio
            ("Treadmill Interval Walk/Run", "cardio", "Cardiovascular endurance and calorie burn on motor treadmill", "Cardiovascular System, Legs", "Maintain upright posture, utilize incline and speed programs as directed.", "Commercial Treadmill", "beginner"),
            ("Elliptical Cross-Trainer", "cardio", "Low-impact full-body cardiovascular training", "Cardio, Glutes, Quads", "Grip moving handlebars, maintain fluid circular pedaling cadence.", "Elliptical Trainer", "beginner"),
            ("Stationary Recumbent Bike", "cardio", "Supported lumbar back cycling for endurance and aerobic recovery", "Cardio, Quads", "Adjust seat distance so knees have slight bend at pedal extension.", "Stationary Recumbent Bike", "beginner"),
            ("Rowing Ergometer", "cardio", "Total-body cardiovascular conditioning and rhythmic stamina", "Cardio, Back, Legs, Core", "Push with legs first, lean slightly back, pull handle to lower ribs.", "Cardio Rower Machine", "intermediate"),
        ]

        for name, cat, desc, muscle, inst, equip, diff in exercises_data:
            stmt = select(Exercise).where(Exercise.name == name)
            res = await db.execute(stmt)
            if not res.scalar_one_or_none():
                db.add(Exercise(
                    name=name,
                    category=cat,
                    description=desc,
                    target_muscle_group=muscle,
                    instructions=inst,
                    equipment_name=equip,
                    difficulty_level=diff,
                    is_archived=False,
                ))
                print(f"Created exercise: {name} ({equip})")

        # 7. Seed Demo Member Details (Arjun Mehra)
        mem_user_stmt = select(User).where(User.email == "member@gymcore.local")
        mem_user_obj = (await db.execute(mem_user_stmt)).scalar_one_or_none()
        if mem_user_obj:
            stmt = select(Member).where(
                (Member.email == "member@gymcore.local") | (Member.user_id == mem_user_obj.id)
            )
            mem_rec = (await db.execute(stmt)).scalar_one_or_none()
            if not mem_rec:
                # Check if GC-1001 is already taken
                existing_gc = (await db.execute(select(Member).where(Member.member_code == "GC-1001"))).scalar_one_or_none()
                if existing_gc:
                    mem_rec = existing_gc
                    mem_rec.user_id = mem_user_obj.id
                    mem_rec.email = "member@gymcore.local"
                    mem_rec.full_name = "Arjun Mehra"
                else:
                    mem_rec = Member(
                        user_id=mem_user_obj.id,
                        member_code="GC-1001",
                        full_name="Arjun Mehra",
                        email="member@gymcore.local",
                        phone="+919876543240",
                        registration_date=date.today() - timedelta(days=60),
                        fitness_goals="Muscle hypertrophy and cardiovascular fitness via machine guided circuits.",
                        emergency_contact_name="Sunita Mehra",
                        emergency_contact_phone="+919876543241",
                        address="Tower B, Cyber Heights, Gachibowli, Hyderabad",
                        status="active",
                        is_archived=False,
                    )
                    db.add(mem_rec)
                await db.flush()
                print("Linked Member record for Arjun Mehra")

            # Seed Active Subscription if not exists
            plan_stmt = select(MembershipPlan).where(MembershipPlan.name == "Annual Core Elite")
            annual_plan = (await db.execute(plan_stmt)).scalar_one_or_none()
            if annual_plan:
                sub_stmt = select(Subscription).where(Subscription.member_id == mem_rec.id)
                existing_sub = (await db.execute(sub_stmt)).first()
                if not existing_sub:
                    sub = Subscription(
                        member_id=mem_rec.id,
                        plan_id=annual_plan.id,
                        start_date=date.today() - timedelta(days=60),
                        end_date=date.today() + timedelta(days=305),
                        original_price_paise=annual_plan.base_price_paise,
                        final_price_paise=annual_plan.base_price_paise,
                        amount_paid_paise=annual_plan.base_price_paise,
                        outstanding_balance_paise=0,
                        status="active",
                    )
                    db.add(sub)
                    await db.flush()

                    inv = Invoice(
                        invoice_number="GC-INV-1001",
                        member_id=mem_rec.id,
                        subscription_id=sub.id,
                        invoice_date=date.today() - timedelta(days=60),
                        subtotal_paise=1525424,
                        tax_paise=274576,
                        total_paise=1800000,
                        amount_paid_paise=1800000,
                        status="paid",
                    )
                    db.add(inv)
                    await db.flush()

                    pay = Payment(
                        member_id=mem_rec.id,
                        subscription_id=sub.id,
                        invoice_id=inv.id,
                        amount_paise=1800000,
                        currency="INR",
                        payment_method="upi",
                        transaction_reference="UPI-REF-99882233",
                        payment_date=date.today() - timedelta(days=60),
                        status="completed",
                        notes="Annual subscription full payment received via UPI",
                    )
                    db.add(pay)
                    print("Created Annual Core Elite subscription & payment for Arjun Mehra")

        await db.commit()
        print("✅ Database seeding completed successfully!")


if __name__ == "__main__":
    asyncio.run(seed_data())
